import { ExternalLink, Phone } from "lucide-react";
import { emergencyContacts, emergencyTelephoneHref, type EmergencyContact } from "../emergencyContacts";

function ContactCard({ contact, featured = false }: { contact: EmergencyContact; featured?: boolean }) {
  const href = emergencyTelephoneHref(contact.number);
  if (!contact.number || !href) return null;

  return (
    <article className={`dm-contact-card${featured ? " is-featured" : ""}`}>
      <h3>{contact.name}</h3>
      <strong className="dm-contact-number">{contact.number}</strong>
      <a href={href} aria-label={`Call ${contact.name} at ${contact.number}`}>
        <Phone aria-hidden="true" /> Call now
      </a>
    </article>
  );
}

export default function EmergencyContacts() {
  const national = emergencyContacts.find((contact) => contact.number === "911");
  const callableContacts = emergencyContacts.filter(
    (contact) => contact.priority >= 2 && Boolean(emergencyTelephoneHref(contact.number)),
  );
  const priority = callableContacts.filter((contact) => contact.priority === 2);
  const responders = callableContacts.filter((contact) => contact.priority > 2);

  return (
    <section className="section container dm-emergency-section" id="emergency-contacts" aria-labelledby="dm-emergency-title">
      <div className="dm-section-heading">
        <div>
          <span className="eyebrow">Emergency assistance</span>
          <h2 id="dm-emergency-title">Local emergency contacts</h2>
          <p className="dm-section-desc">Tell the responder your barangay, exact location, incident, and number of people needing help.</p>
        </div>
      </div>

      <div className="dm-priority-contacts" aria-label="Priority emergency hotlines">
        {priority.map((contact) => <ContactCard key={contact.id} contact={contact} featured />)}
      </div>

      <h3 className="dm-responders-title">Other verified responders</h3>
      <div className="dm-responders-grid">
        {responders.map((contact) => <ContactCard key={contact.id} contact={contact} />)}
      </div>

      <details className="dm-contact-sources">
        <summary>Contact sources and verification dates</summary>
        <ul>
          {callableContacts.map((contact) => (
            <li key={contact.id}>
              <span>{contact.name}</span>
              <a href={contact.sourceUrl} target="_blank" rel="noreferrer">
                {contact.sourceLabel} · verified {contact.verifiedOn} <ExternalLink aria-hidden="true" />
              </a>
            </li>
          ))}
        </ul>
      </details>

      {national && (
        <p className="dm-national-hotline">
          National emergency hotline: <a href={emergencyTelephoneHref(national.number) ?? undefined}>Call 911</a> ·{" "}
          <a href={national.sourceUrl} target="_blank" rel="noreferrer">official source <ExternalLink aria-hidden="true" /></a>.
          911 routing is handled by authorized telecommunications services; BetterMC cannot confirm the answering center.
        </p>
      )}
    </section>
  );
}
