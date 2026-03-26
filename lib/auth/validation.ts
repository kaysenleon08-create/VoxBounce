/** Client-safe email/password rules for VoxBounce auth forms. */

export function validateEmail(email: string): string | null {
  const t = email.trim().toLowerCase();
  if (!t) return "Email is required.";
  // Practical format check (not full RFC)
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(t)) {
    return "Enter a valid email address.";
  }
  return null;
}

export function validatePassword(password: string): string | null {
  if (password.length < 8) {
    return "Password must be at least 8 characters.";
  }
  if (!/[a-zA-Z]/.test(password)) {
    return "Password must include at least one letter.";
  }
  if (!/[0-9]/.test(password)) {
    return "Password must include at least one number.";
  }
  return null;
}
