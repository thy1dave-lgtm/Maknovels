const defaultSuperAdmins = [
  "makasidavid955@gmail.com",
  "lwlmumuni@gmail.com"
];

function superAdminEmails() {
  const configured = process.env.SUPER_ADMIN_EMAILS;
  return (configured ? configured.split(",") : defaultSuperAdmins)
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean);
}

module.exports = { superAdminEmails };
