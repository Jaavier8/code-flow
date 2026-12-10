export function validate(schema) {
  return (req, _res, next) => {
    const result = schema.safeParse(req.body);
    if (!result.success) {
      const message = result.error.issues.map((i) => i.message).join(', ');
      return next(Object.assign(new Error(message), { status: 400 }));
    }
    req.body = result.data;
    next();
  };
}
