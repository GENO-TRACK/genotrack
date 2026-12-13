export const DEMO_OTP = "1234";
const LOCAL_ACCOUNTS_KEY = "genotrack_local_demo_accounts";

export const DEMO_ACCOUNTS = [
  {
    id: "demo-admin",
    fullName: "Demo Admin",
    email: "admin.demo@genotrack.local",
    phoneNumber: "01000000001",
    nationalId: "10000000000001",
    password: "DemoAdmin1!",
    role: "admin",
    hospitalRole: null,
    demoRole: "admin",
  },
  {
    id: "demo-hospital-admin",
    fullName: "Demo Hospital Admin",
    email: "hospital.admin@genotrack.local",
    phoneNumber: "01000000002",
    nationalId: "10000000000002",
    password: "DemoHospital1!",
    role: "hospital_staff",
    hospitalRole: "hospital_admin",
    demoRole: "hospitalAdmin",
  },
  {
    id: "demo-geneticist",
    fullName: "Demo Geneticist",
    email: "geneticist@genotrack.local",
    phoneNumber: "01000000003",
    nationalId: "10000000000003",
    password: "DemoGenetics1!",
    role: "hospital_staff",
    hospitalRole: "geneticist",
    demoRole: "geneticist",
  },
  {
    id: "demo-hospital-staff",
    fullName: "Demo Hospital Staff",
    email: "hospital.staff@genotrack.local",
    phoneNumber: "01000000004",
    nationalId: "10000000000004",
    password: "DemoStaff1!",
    role: "hospital_staff",
    hospitalRole: "staff",
    demoRole: "hospitalStaff",
  },
  {
    id: "demo-lab-technician",
    fullName: "Demo Lab Technician",
    email: "lab.tech@genotrack.local",
    phoneNumber: "01000000005",
    nationalId: "10000000000005",
    password: "DemoLab1!",
    role: "lab_technician",
    hospitalRole: null,
    demoRole: "labTechnician",
  },
  {
    id: "demo-police-investigator",
    fullName: "Demo Police Investigator",
    email: "police.demo@genotrack.local",
    phoneNumber: "01000000006",
    nationalId: "10000000000006",
    password: "DemoPolice1!",
    role: "police_investigator",
    hospitalRole: null,
    demoRole: "policeInvestigator",
  },
];

export function findDemoAccount(nationalId, password) {
  return getDemoAccounts().find(
    (account) =>
      account.nationalId === nationalId && account.password === password,
  );
}

export function findDemoAccountById(userId) {
  return getDemoAccounts().find((account) => account.id === userId);
}

function getLocalAccounts() {
  const raw = sessionStorage.getItem(LOCAL_ACCOUNTS_KEY);
  if (!raw) return [];

  try {
    const accounts = JSON.parse(raw);
    if (!Array.isArray(accounts)) {
      throw new Error("Expected an account list.");
    }
    return accounts;
  } catch {
    throw new Error(
      "Local demo account data is invalid. Clear this tab's session storage and try again.",
    );
  }
}

function saveLocalAccounts(accounts) {
  sessionStorage.setItem(LOCAL_ACCOUNTS_KEY, JSON.stringify(accounts));
}

function getDemoAccounts() {
  return [...DEMO_ACCOUNTS, ...getLocalAccounts()];
}

export function createDemoAccount(data) {
  const accounts = getLocalAccounts();
  const email = data.email.trim().toLowerCase();

  if (
    getDemoAccounts().some(
      (account) =>
        account.email.toLowerCase() === email ||
        account.nationalId === data.nationalId,
    )
  ) {
    throw new Error("That email or National ID is already registered.");
  }

  const account = {
    id: `demo-signup-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    fullName: data.fullName.trim(),
    email,
    phoneNumber: data.phoneNumber.trim(),
    nationalId: data.nationalId.trim(),
    password: data.password,
    role: "pending",
    hospitalRole: null,
    status: "pending",
    isEmailVerified: false,
    createdAt: new Date().toISOString(),
  };

  saveLocalAccounts([...accounts, account]);
  return account;
}

export function verifyDemoRegistration(userId, code) {
  if (code !== DEMO_OTP) {
    throw new Error(`Use demo OTP ${DEMO_OTP}.`);
  }

  const accounts = getLocalAccounts();
  const account = accounts.find((item) => item.id === userId);
  if (!account) throw new Error("Local registration was not found.");

  account.status = "active";
  account.isEmailVerified = true;
  saveLocalAccounts(accounts);

  return {
    message: "Email verified successfully. Account is now active.",
    userId,
    status: account.status,
    isEmailVerified: account.isEmailVerified,
  };
}

export function listDemoAccessRequests() {
  return getDemoAccounts()
    .filter((account) => account.role === "pending")
    .map((account) => ({
      id: account.id,
      fullName: account.fullName,
      email: account.email,
      phoneNumber: account.phoneNumber,
      isEmailVerified: account.isEmailVerified ?? false,
      createdAt: account.createdAt ?? new Date(0).toISOString(),
    }));
}

export function assignDemoRole({ userId, role, hospitalRole }) {
  const accounts = getLocalAccounts();
  const account = accounts.find(
    (item) => item.id === userId && item.role === "pending",
  );
  if (!account) {
    throw new Error("Local access request was not found or was already assigned.");
  }

  account.role = role;
  account.hospitalRole =
    role === "hospital_staff" ? hospitalRole || "staff" : null;
  saveLocalAccounts(accounts);

  return {
    id: account.id,
    role: account.role,
    hospitalRole: account.hospitalRole,
  };
}
