// Public build-time settings. Never use an actual personal/home address or secret
// without the maintainer's approval. No invented legal identity is substituted.
const env = import.meta.env || {};
export const site = Object.freeze({
  operator: (env.VITE_PUBLIC_OPERATOR_NAME || "").trim(),
  contact: (env.VITE_PUBLIC_PRIVACY_EMAIL || "").trim(),
  address: (env.VITE_PUBLIC_OPERATOR_ADDRESS || "").trim(),
  repository: "https://github.com/ohi07/SimuCity",
});
export const policies = Object.freeze({
  privacy: "Privacy Policy",
  terms: "Terms and Conditions",
  cookies: "Cookie Policy",
  refunds: "Refund and Cancellation Policy",
});
export function policyRoute(search) {
  const name = new URLSearchParams(search).get("legal");
  return Object.hasOwn(policies, name) ? name : null;
}
export function policyHref(name, base = "") {
  return base + "?legal=" + name;
}
