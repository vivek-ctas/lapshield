import Joi from 'joi';

const cartLineSchema = Joi.object().keys({
  product_id: Joi.string().trim(),
  id: Joi.alternatives().try(Joi.string().trim(), Joi.number()),
  slug: Joi.string().trim(),
  quantity: Joi.number().integer().min(1).max(10),
  qty: Joi.number().integer().min(1).max(10),
});

export const quoteCart = {
  body: Joi.object().keys({
    items: Joi.array().items(cartLineSchema).min(1).max(25).required(),
  }),
};

export const createPublicOrder = {
  body: Joi.object().keys({
    client_order_id: Joi.string().trim().max(120),
    customerName: Joi.string().trim().min(2).max(120).required(),
    email: Joi.string().email().trim().lowercase().required(),
    phone: Joi.string().trim().min(10).max(20).required(),
    country: Joi.string().trim().max(80).default('India'),
    state: Joi.string().trim().min(2).max(80).required(),
    address: Joi.string().trim().min(3).max(300).required(),
    line2: Joi.string().trim().allow('').max(200),
    city: Joi.string().trim().allow('').max(100),
    pincode: Joi.string().trim().allow('').max(12),
    postalCode: Joi.string().trim().allow('').max(12),
    landmark: Joi.string().trim().allow('').max(200),
    customer_note: Joi.string().trim().allow('').max(500),
    discountCode: Joi.string().trim().allow('').max(40),
    billingSameAsDelivery: Joi.boolean().default(true),
    billingAddress: Joi.object()
      .keys({
        fullName: Joi.string().trim().allow('').max(120),
        country: Joi.string().trim().allow('').max(80),
        address: Joi.string().trim().allow('').max(300),
        city: Joi.string().trim().allow('').max(100),
        postalCode: Joi.string().trim().allow('').max(12),
      })
      .allow(null),
    website: Joi.string().allow('').max(0), // honeypot
    items: Joi.array().items(cartLineSchema).min(1).max(25).required(),
  }),
};

export const transitionOrderStatus = {
  params: Joi.object().keys({
    orderId: Joi.string().required(),
  }),
  body: Joi.object().keys({
    status: Joi.string()
      .valid('payment_verified', 'shipped', 'delivered', 'cancelled')
      .required(),
    utr: Joi.string().trim().allow('').max(100),
    paid_amount: Joi.number().min(0).max(10000000),
    confirm_mismatch: Joi.boolean(),
    courier: Joi.string().trim().allow('').max(120),
    tracking_number: Joi.string().trim().allow('').max(120),
    tracking_url: Joi.string().uri().allow('').max(400),
    note: Joi.string().trim().allow('').max(500),
  }),
};

export const updateOrderNote = {
  params: Joi.object().keys({
    orderId: Joi.string().required(),
  }),
  body: Joi.object().keys({
    admin_note: Joi.string().trim().allow('').max(1000).required(),
  }),
};

export const resendOrderEmail = {
  params: Joi.object().keys({
    orderId: Joi.string().required(),
  }),
  body: Joi.object().keys({
    type: Joi.string().valid('confirmation', 'payment_verified', 'shipped').required(),
  }),
};
