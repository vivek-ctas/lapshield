import Joi from 'joi';

export const updateSettings = {
  body: Joi.object().keys({
    brand: Joi.object()
      .keys({
        _id: Joi.any().strip(),
        id: Joi.any().strip(),
        name: Joi.string().trim().min(1).max(120),
        tagline: Joi.string().trim().allow('').max(300),
        email: Joi.string().email().trim().lowercase().allow(''),
        phone_display: Joi.string().trim().allow('').max(40),
        phone_href: Joi.string().trim().allow('').max(60),
        whatsapp_number: Joi.string().trim().allow('').max(30),
        website: Joi.string().trim().allow('').max(120),
        address: Joi.string().trim().allow('').max(300),
        logo_url: Joi.string().uri({ allowRelative: true }).allow(''),
        hero_image: Joi.string().uri({ allowRelative: true }).allow(''),
        privacy_image: Joi.string().uri({ allowRelative: true }).allow(''),
        blue_light_image: Joi.string().uri({ allowRelative: true }).allow(''),
        clear_image: Joi.string().uri({ allowRelative: true }).allow(''),
        social_links: Joi.array().items(
          Joi.object().keys({
            _id: Joi.any().strip(),
            id: Joi.any().strip(),
            name: Joi.string().trim().required(),
            href: Joi.string().uri().required(),
          }),
        ),
      }),
    shipping: Joi.object()
      .keys({
        _id: Joi.any().strip(),
        id: Joi.any().strip(),
        free_shipping_min_items: Joi.number().integer().min(1).max(100),
        shipping_fee: Joi.number().min(0).max(10000),
        method_label: Joi.string().trim().allow('').max(200),
      }),
    payment: Joi.object()
      .keys({
        _id: Joi.any().strip(),
        id: Joi.any().strip(),
        upi_id: Joi.string().trim().allow('').max(120),
        payee_name: Joi.string().trim().allow('').max(120),
        gpay_number: Joi.string().trim().allow('').max(30),
        phonepe_number: Joi.string().trim().allow('').max(30),
        instruction_text: Joi.string().trim().allow('').max(500),
        qr_image_url: Joi.string().uri({ allowRelative: true }).allow(''),
      }),
    notifications: Joi.object()
      .keys({
        _id: Joi.any().strip(),
        id: Joi.any().strip(),
        admin_emails: Joi.array().items(Joi.string().email().trim().lowercase()).max(20),
      }),
    orders: Joi.object()
      .keys({
        _id: Joi.any().strip(),
        id: Joi.any().strip(),
        unpaid_expiry_hours: Joi.number().integer().min(0).max(720),
      }),
  }),
};
