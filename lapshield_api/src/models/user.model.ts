import mongoose, { type Document, Schema, type Model, type Query } from 'mongoose';
import validator from 'validator';
import bcrypt from 'bcryptjs';
import { roles } from '../config/roles.js';
import { toJSON } from './plugins/toJSON.plugin.js';
import { paginate, type PaginateOptions, type PaginateResult } from './plugins/paginate.plugin.js';

export interface IUser extends Document {
  name: string;
  email: string;
  password: string;
  role: string;
  is_email_verified: boolean;
  status: number; // 1 = active, 0 = inactive, 2 = deleted
  contact_number?: string;
  avatar?: string;
  created_at: Date;
  updated_at: Date;
  isPasswordMatch(password: string): Promise<boolean>;
}

export interface IUserModel extends Model<IUser> {
  isEmailTaken(email: string, excludeUserId?: mongoose.Types.ObjectId): Promise<boolean>;
  paginate(filter: Record<string, any>, options: PaginateOptions): Promise<PaginateResult<IUser>>;
}

const userSchema = new Schema<IUser, IUserModel>(
  {
    name: { type: String, required: true, trim: true },
    email: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      lowercase: true,
      validate: {
        validator: (value: string) => validator.isEmail(value),
        message: 'Invalid email',
      },
    },
    password: {
      type: String,
      trim: true,
      minlength: 8,
      private: true,
      validate: {
        validator: (value: string) => !value || (!!value.match(/\d/) && !!value.match(/[a-zA-Z]/)),
        message: 'Password must contain at least one letter and one number',
      },
    },
    role: { type: String, enum: roles, default: 'STAFF' },
    is_email_verified: { type: Boolean, default: false },
    status: { type: Number, default: 1 },
    contact_number: { type: String, trim: true },
    avatar: { type: String, trim: true },
  },
  { timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' } },
);

userSchema.plugin(toJSON);
userSchema.plugin(paginate);

userSchema.statics.isEmailTaken = async function (
  email: string,
  excludeUserId?: mongoose.Types.ObjectId,
): Promise<boolean> {
  const user = await this.findOne({ email, _id: { $ne: excludeUserId } });
  return !!user;
};

userSchema.methods.isPasswordMatch = async function (password: string): Promise<boolean> {
  return bcrypt.compare(password, this.get('password') as string);
};

// Hash password on save / update. `this` typing uses any to avoid Mongoose 8 TS friction.
(userSchema as any).pre('save', async function (this: IUser) {
  if (this.isModified('password') && this.get('password')) {
    this.set('password', bcrypt.hashSync(this.get('password') as string, 8));
  }
});

(userSchema as any).pre('findOneAndUpdate', async function (this: Query<any, IUser>) {
  const update = this.getUpdate() as Record<string, any> | null;
  if (update && update.password) {
    this.setUpdate({ ...update, password: bcrypt.hashSync(update.password, 8) });
  }
});

export const User = mongoose.model<IUser, IUserModel>('tbl_user', userSchema);
