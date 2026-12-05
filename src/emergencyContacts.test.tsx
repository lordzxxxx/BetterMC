import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import EmergencyContacts from "./components/EmergencyContacts";
import { emergencyContacts, emergencyTelephoneHref } from "./emergencyContacts";

describe("Project NOAH emergency directory", () => {
  it("only creates calling links for verified, valid numbers", () => {
    render(<EmergencyContacts />);
    fireEvent.click(screen.getByText("Contact sources and verification dates"));
    const sources = document.querySelector(".dm-contact-sources");
    expect(sources).not.toBeNull();
    expect(emergencyContacts[0].id).toBe("911");
    expect(emergencyContacts[1].id).toBe("cdrrmo");
    expect(screen.queryByRole("heading", { name: emergencyContacts[0].name })).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Call 911" })).toHaveAttribute("href", "tel:911");
    for (const contact of emergencyContacts.slice(1)) {
      const expected = emergencyTelephoneHref(contact.number);
      if (!expected) {
        expect(screen.queryByRole("heading", { name: contact.name })).not.toBeInTheDocument();
        continue;
      }
      const card = screen.getByRole("heading", { name: contact.name }).closest("article");
      expect(card).not.toBeNull();
      const source = within(sources as HTMLElement).getByText(contact.name).closest("li");
      expect(source).toHaveTextContent(contact.verifiedOn);
      expect(within(source!).getByRole("link")).toHaveAttribute("href", contact.sourceUrl);
      const link = within(card!).queryByRole("link", { name: `Call ${contact.name} at ${contact.number}` });
      expect(link).toHaveAttribute("href", expected);
    }
    expect(screen.queryByText(/Number unavailable/i)).not.toBeInTheDocument();
    expect(emergencyTelephoneHref("123<script>" )).toBeNull();
    expect(emergencyTelephoneHref(null)).toBeNull();
  });
});
