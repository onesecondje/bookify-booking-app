export type OwnerSession = {
  token: string;
  business: { id: string; name: string; timeZone: string } | null;
};
