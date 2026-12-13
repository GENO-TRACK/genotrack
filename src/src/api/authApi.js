const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL || "http://localhost:3000"
).replace(/\/$/, "");

async function request(path, options = {}) {
  let response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      ...options,
      headers: {
        "Content-Type": "application/json",
        ...(options.headers || {}),
      },
    });
  } catch {
    throw new Error(
      "Unable to connect to the GenoTrack service. Check your connection and try again.",
    );
  }

  let data = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }

  if (!response.ok) {
    const messages = {
      400: "Please check the information you entered.",
      401: "Invalid credentials or verification code.",
      403: "Your access request is awaiting administrator approval.",
      409: "This account could not be verified. Check your details or request a new code.",
      429: "Please wait before requesting another OTP.",
      500: "The service is temporarily unavailable. Please try again.",
    };
    const message = messages[response.status] || "The request could not be completed.";
    throw new Error(message);
  }

  return data;
}

export function registerUser(data) {
  return request("/users/register", {
    method: "POST",
    body: JSON.stringify({
      fullName: data.fullName,
      nationalId: data.nationalId,
      email: data.email,
      phoneNumber: data.phoneNumber,
      password: data.password,
    }),
  });
}

export function loginUser({ nationalId, password }) {
  return request("/users/login", {
    method: "POST",
    body: JSON.stringify({ nationalId, password }),
  });
}

export function verifyRegistrationOtp({ userId, otp }) {
  return request("/users/verify-registration-otp", {
    method: "POST",
    body: JSON.stringify({ userId, otp }),
  });
}

export function verifyLoginOtp({ userId, otp }) {
  return request("/users/verify-login-otp", {
    method: "POST",
    body: JSON.stringify({ userId, otp }),
  });
}

export function resendOtp({ userId, purpose }) {
  return request("/users/resend-otp", {
    method: "POST",
    body: JSON.stringify({ userId, purpose }),
  });
}

export function getCurrentUser(accessToken) {
  return request("/users/me", {
    method: "GET",
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });
}

export function listAccessRequests(accessToken) {
  return request("/admin/access-requests", {
    method: "GET",
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });
}

export function assignAccessRole(
  { userId, role, hospitalRole },
  accessToken,
) {
  return request(`/admin/access-requests/${encodeURIComponent(userId)}/role`, {
    method: "PATCH",
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
    body: JSON.stringify({ role, hospitalRole }),
  });
}
