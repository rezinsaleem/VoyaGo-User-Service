import User from '../entities/user';
import { RegisterUser, UpdateUserRequest, UserInterface } from '../utilities/interface';
import { logger } from '../observability/logger';

export default class UserRepository {
  
  findByEmail = async (email: string): Promise<UserInterface | null> => {
    try {
      const userData = await User.findOne({ email });
      return userData;
    } catch (error) {
      logger.error('Error in findByEmail:', (error as Error).message);
      return null;
    }
  };

  saveUser = async (userData: RegisterUser): Promise<{ message: string }> => {
    const newUser = new User({
      name: userData.name,
      email: userData.email,
      phoneNumber: userData.phoneNumber,
      password: userData.password,
      userImage: userData.userImage,
    });

    try {
      await newUser.save();
      logger.info('User saved into the database.');
      return { message: 'UserCreated' }; 
    } catch (error) {
      logger.error('Error saving user:', (error as Error).message);
      return { message: (error as Error).message }; 
    }
  };

  findById = async (id: string) => {
    try {
      const user = await User.findById(id)
      return user;
    } catch (error) {
      logger.error('Error finding User: ', (error as Error).message);
      throw new Error('User search failed', { cause: error });
    }
  };

  findByIdAndUpdate = async (
    id: string,
    updates: Partial<UpdateUserRequest> ,
  ): Promise<{ message: string }> => {
    try {
      const updatedUser = await User.findByIdAndUpdate(
        id,
        updates,
        { new: true, runValidators: true }
      );
      if (!updatedUser) {
        logger.info('User not found.');
        return { message: 'User not found.' };
      }
      logger.info('User updated successfully.');
      return { message: 'UserUpdated' };
    } catch (error) {
      logger.error('Error updating user:', (error as Error).message);
      return { message: (error as Error).message };
    }
  };

  findAll = async () => {
    try {
      const users = await User.find()
      return users;
    } catch (error) {
      logger.error('Error finding User: ', (error as Error).message);
      throw new Error('User search failed', { cause: error });
    }
  }; 

  find = async (id: string) => {
    try {
      const user = await User.findById(id)
      return user;
    } catch (error) {
      logger.error('Error finding service: ', (error as Error).message);
      throw new Error('Service search failed', { cause: error });
    }
  };

  findRider = async (riderIds: string[]) => {
    try {
      const users = await User.find({ _id: { $in: riderIds } });
      return users;
    } catch (error) {
      logger.error('Error finding User: ', (error as Error).message);
      throw new Error('User search failed', { cause: error });
    }
  };
  
}