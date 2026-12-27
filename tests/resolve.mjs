// Uygulama kodu import'larda ".js" yazmıyor; Node bunu kendisi bulamadığı için ekliyoruz.
export async function resolve(specifier, context, next) {
  try {
    return await next(specifier, context);
  } catch (e) {
    if (specifier.startsWith('.')) return next(`${specifier}.js`, context);
    throw e;
  }
}
