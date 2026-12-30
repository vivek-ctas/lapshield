import httpStatus from 'http-status';
import mongoose from 'mongoose';
import { User } from '../models/index.js';
import type { IUser } from '../models/user.model.js';
import { ApiError } from '../utils/ApiError.js';
import { createResponse, normalizeEmail } from './common.service.js';
import { systemLog } from '../utils/system-log.js';

export const createUser = async (
  payload: {
    name: string;
    email: string;
    role?: string;
    contact_number?: string;
  },
  actorId?: string,
) => {
  const email = normalizeEmail(payload.email);
  if (await User.isEmailTaken(email)) {
    throw new ApiError(httpStatus.BAD_REQUEST, 'Email is already taken');
  }
  const user = await User.create({ ...payload, email });
  await systemLog({
    operation: 'CREATE',
    key: 'user',
    data: { id: user._id, email: user.email, role: user.role },
    actorId,
    userEmail: user.email,
    userName: user.name,
  });
  return createResponse(httpStatus.CREATED, 'User created successfully.', { user });
};

export const queryUsers = async (filter: Record<string, any>, options: Record<string, any>) => {
  const queryFilter: Record<string, any> = { ...filter };
  queryFilter.status = queryFilter.status !== undefined ? queryFilter.status : { $ne: 2 };

  const q = typeof options.q === 'string' ? options.q.trim() : '';
  if (q) {
    const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(escaped, 'i');
    queryFilter.$or = [{ name: regex }, { email: regex }, { role: regex }];
  }

  const queryOptions = { ...options };
  delete queryOptions.q;
  const result = await (User as any).paginate(queryFilter, queryOptions);
  return createResponse(httpStatus.OK, 'Users fetched successfully.', result);
};

export const getUserById = async (id: string) => {
  if (!mongoose.isValidObjectId(id)) {
    throw new ApiError(httpStatus.BAD_REQUEST, 'Invalid user id');
  }
  const user = await User.findById(id);
  if (!user || user.status === 2) {
    throw new ApiError(httpStatus.NOT_FOUND, 'User not found');
  }
  return user;
};

const assertNotLastAdmin = async (user: IUser, nextRole?: string, nextStatus?: number) => {
  const losesAdminAccess =
    user.role === 'ADMIN' &&
    ((nextStatus !== undefined && nextStatus !== 1) ||
      (nextRole !== undefined && nextRole !== 'ADMIN'));
  if (!losesAdminAccess) return;

  const otherActiveAdmins = await User.countDocuments({
    role: 'ADMIN',
    status: 1,
    _id: { $ne: user._id },
  });
  if (otherActiveAdmins === 0) {
    throw new ApiError(httpStatus.BAD_REQUEST, 'Cannot remove or disable the last active admin');
  }
};

export const updateUserById = async (
  id: string,
  updateBody: Record<string, any>,
  actorId?: string,
) => {
  const user = await getUserById(id);
  delete updateBody.email;
  delete updateBody.password;

  if (actorId && String(user._id) === actorId) {
    const losesOwnAccess =
      (updateBody.status !== undefined && updateBody.status !== 1) ||
      (updateBody.role !== undefined && updateBody.role !== user.role);
    if (losesOwnAccess) {
      throw new ApiError(
        httpStatus.BAD_REQUEST,
        'You cannot deactivate or demote your own account',
      );
    }
  }
  await assertNotLastAdmin(user, updateBody.role, updateBody.status);

  const before = user.toObject();
  Object.assign(user, updateBody);
  await user.save();

  await systemLog({
    operation: 'UPDATE',
    key: 'user',
    data: user.toObject(),
    existingData: before,
    actorId,
    userEmail: user.email,
    userName: user.name,
  });

  return createResponse(httpStatus.OK, 'User updated successfully.', { user });
};

export const deleteUserById = async (id: string, actorId?: string) => {
  const user = await getUserById(id);
  if (actorId && String(user._id) === actorId) {
    throw new ApiError(httpStatus.BAD_REQUEST, 'You cannot delete your own account');
  }
  await assertNotLastAdmin(user, undefined, 2);
  const before = user.toObject();
  user.status = 2;
  await user.save();
  await systemLog({
    operation: 'DELETE',
    key: 'user',
    data: { id: user._id },
    existingData: before,
    actorId,
    userEmail: user.email,
    userName: user.name,
  });
  return createResponse(httpStatus.OK, 'User deleted successfully.');
};
