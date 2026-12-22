import path from 'path';
import * as grpc from '@grpc/grpc-js';
import * as protoLoader from '@grpc/proto-loader';
import { env } from './config/env';
import RegisterController from './controllers/registerController';
import LoginController from './controllers/loginController';
import AdminController from './controllers/adminController';
import UserController from './controllers/userController';

const loginController = new LoginController();
const registerController = new RegisterController();
const adminController = new AdminController();
const userController = new UserController();
import { connectDB, disconnectDB } from './config/mongo';
import { connectRedis, disconnectRedis } from './services/redisClient';

// proto/ sits at the repo root, one level above both src/ and dist/.
const PROTO_PATH = path.resolve(__dirname, '../proto/user.proto');

const packageDef = protoLoader.loadSync(PROTO_PATH, {
  keepCase: true,
  longs: String,
  enums: String,
  defaults: true,
  oneofs: true,
});

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const grpcObject = grpc.loadPackageDefinition(packageDef) as any;
const serviceDef = grpcObject.user?.User?.service;
if (!serviceDef) {
  console.error('Failed to load the User service from user.proto');
  process.exit(1);
}

const server = new grpc.Server();

server.addService(serviceDef, {
  SignupOtp: registerController.signupOtp,
  ResendOtp: registerController.resendOtp,
  RegisterUser: registerController.registerUser,
  IsBlocked: userController.isBlocked,

  LoginUser: loginController.loginUser,
  GoogleLoginUser: loginController.googleLoginUser,
  ForgotPassOtp: loginController.forgotPassOtp,
  OtpVerify: loginController.otpVerify,
  UpdatePassword: loginController.updatePassword,

  UpdateUser: userController.updateUser,
  ChangePassword: userController.changePassword,

  AdminLogin: adminController.adminLogin,
  GetUsers: userController.getUsers,
  GetUser: userController.getUser,
  BlockUser: userController.blockUser,
  VerifyUser: userController.verifyUser,
  UserVerification: userController.userVerification,

  GetUsersByRides: userController.getUsersByRides,
});

async function start(): Promise<void> {
  await connectDB();
  await connectRedis();
  const address = `${env.GRPC_HOST}:${env.GRPC_PORT}`;
  await new Promise<void>((resolve, reject) => {
    server.bindAsync(address, grpc.ServerCredentials.createInsecure(), (err) =>
      err ? reject(err) : resolve(),
    );
  });
  console.log(`User-Service gRPC server listening on ${address}`);
}

async function shutdown(signal: string): Promise<void> {
  console.log(`${signal} received, shutting down User-Service`);
  setTimeout(() => process.exit(1), 10_000).unref();
  try {
    await new Promise<void>((resolve) => server.tryShutdown(() => resolve()));
    await disconnectDB();
    await disconnectRedis();
    process.exit(0);
  } catch (err) {
    console.error('Error during shutdown:', err);
    process.exit(1);
  }
}

process.on('SIGTERM', () => void shutdown('SIGTERM'));
process.on('SIGINT', () => void shutdown('SIGINT'));

start().catch((err) => {
  console.error('Failed to start User-Service:', err);
  process.exit(1);
});
