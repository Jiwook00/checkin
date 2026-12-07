if (process.env.NODE_ENV !== "production" && process.env.CI !== "true") {
  const { default: husky } = await import("husky");
  const message = husky();
  if (message) console.error(message);
}
