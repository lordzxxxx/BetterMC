import { z } from "zod";
import rawContacts from "./emergencyContacts.json";

const contactSchema = z.object({
  id: z.string().min(1),
  category: z.string().min(1),
  name: z.string().min(1),
  department: z.string().min(1),
  services: z.string().min(1),
  number: z.string().regex(/^(?:911|143|0\d{3}-\d{3}-\d{4})$/).nullable(),
  sourceLabel: z.string().min(1),
  sourceUrl: z.string().url().startsWith("https://"),
  verifiedOn: z.iso.date(),
  priority: z.number().int().positive(),
});

export type EmergencyContact = z.infer<typeof contactSchema>;

export const emergencyContacts: EmergencyContact[] = z.array(contactSchema).parse(rawContacts)
  .sort((a, b) => a.priority - b.priority);

export function emergencyTelephoneHref(number: string | null): string | null {
  if (!number || !/^(?:911|143|0\d{3}-\d{3}-\d{4})$/.test(number)) return null;
  return `tel:${number.replaceAll("-", "")}`;
}
