// The AI team is an email allow-list (TEAM_EMAILS, comma separated). Everyone else who signs in is a requester.
export const teamEmails = (list = process.env.TEAM_EMAILS ?? "") =>
  list.toLowerCase().split(/[,;\s]+/).filter(Boolean); // commas, spaces or one per line all work
export const isTeam = (email: string, list = process.env.TEAM_EMAILS ?? "") => teamEmails(list).includes(email.toLowerCase());
