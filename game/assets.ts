// Bound the whole operation, including image decoding after the request ends.
export function withAssetTimeout<T>(asset: Promise<T>) {
  let timer: ReturnType<typeof setTimeout>;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error("Asset load timed out")), 15_000);
  });
  return Promise.race([asset, timeout]).finally(() => clearTimeout(timer));
}
