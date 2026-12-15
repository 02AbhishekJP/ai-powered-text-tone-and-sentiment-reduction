const EMAIL_REGEX = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/;
const SPECIAL_CHAR_REGEX = /[!@#$%^&*(),.?":{}|<>_\-+=[\]\\/;~`']/;

export interface PasswordRequirementCheck {
  id: string;
  label: string;
  met: boolean;
}

export function validateEmail(email: string): string | null {
  const normalized = email.trim().toLowerCase();
  if (!normalized) {
    return "Email address is required.";
  }
  if (!EMAIL_REGEX.test(normalized)) {
    return "Please enter a valid email address.";
  }
  return null;
}

export function getPasswordRequirements(password: string): PasswordRequirementCheck[] {
  return [
    { id: "length", label: "At least 8 characters", met: password.length >= 8 },
    { id: "upper", label: "One uppercase letter (A-Z)", met: /[A-Z]/.test(password) },
    { id: "lower", label: "One lowercase letter (a-z)", met: /[a-z]/.test(password) },
    { id: "digit", label: "One number (0-9)", met: /\d/.test(password) },
    {
      id: "special",
      label: "One special character (!@#$...)",
      met: SPECIAL_CHAR_REGEX.test(password),
    },
  ];
}

export function validatePassword(password: string): string | null {
  if (!password) {
    return "Password is required.";
  }
  const checks = getPasswordRequirements(password);
  const failed = checks.find((check) => !check.met);
  if (failed) {
    return `Password requirement not met: ${failed.label.toLowerCase()}.`;
  }
  if (password.length > 128) {
    return "Password must not exceed 128 characters.";
  }
  return null;
}
