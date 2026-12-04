import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import EmergencyContacts from "./components/EmergencyContacts";
import { emergencyContacts, emergencyTelephoneHref } from "./emergencyContacts";

describe("Project NOAH emergency directory", () => {
  it("only creates calling links for verified, valid numbers", () => {
    render(<EmergencyContacts />);
    expect(emergencyContacts[0].id).toBe("911");
    expect(emergencyContacts[1].id).toBe("cdrrmo");
    for (const contact of emergencyContacts) {
      const card = screen.getByRole("heading", { name: contact.name }).closest("article");
      expect(card).not.toBeNull();
      expect(within(card!).getByText(new RegExp(contact.verifiedOn))).toBeInTheDocument();
      const link = within(card!).queryByRole("link", { name: `Call ${contact.name} at ${contact.number}` });
      const expected = emergencyTelephoneHref(contact.number);
      if (expected) expect(link).toHaveAttribute("href", expected);
      else expect(link).not.toBeInTheDocument();
    }
    expect(emergencyTelephoneHref("123<script>" )).toBeNull();
    expect(emergencyTelephoneHref(null)).toBeNull();
  });
});
