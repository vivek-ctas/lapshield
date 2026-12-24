import httpStatus from 'http-status';
import { SiteSetting, type ISiteSetting } from '../models/site-setting.model.js';

export const getSettings = async (): Promise<ISiteSetting> => {
  let doc = await SiteSetting.findOne({ key: 'default' });
  if (!doc) {
    doc = await SiteSetting.create({ key: 'default' });
  }
  return doc;
};

export const updateSettings = async (payload: Partial<ISiteSetting>) => {
  const doc = await getSettings();
  if (payload.brand) doc.brand = { ...doc.brand, ...payload.brand };
  if (payload.shipping) doc.shipping = { ...doc.shipping, ...payload.shipping };
  if (payload.payment) doc.payment = { ...doc.payment, ...payload.payment };
  if (payload.notifications) doc.notifications = { ...doc.notifications, ...payload.notifications };
  if (payload.orders) doc.orders = { ...doc.orders, ...payload.orders };
  await doc.save();
  return {
    status: httpStatus.OK,
    message: 'Settings updated successfully.',
    data: { settings: doc },
  };
};
