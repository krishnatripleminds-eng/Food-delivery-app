export function nextPasswordVisibility(current: boolean) {
  return !current;
}

export function passwordInputType(visible: boolean): "text" | "password" {
  return visible ? "text" : "password";
}
