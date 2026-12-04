import { ExternalLink, Phone, ShieldAlert } from "lucide-react";
import { emergencyContacts, emergencyTelephoneHref, type EmergencyContact } from "../emergencyContacts";

function ContactCard({ contact }: { contact: EmergencyContact }) {
  const href = emergencyTelephoneHref(contact.number);
  return (
    <article className="dm-contact-card">
      <div className="dm-contact-copy">
        <h3>{contact.name}</h3>
      </div>
      <div className="dm-contact-action">
        <strong>{contact.number ?? "Number unavailable"}</strong>
        {href ? (
          <a href={href} aria-label={`Call ${contact.name} at ${contact.number}`}>
            <Phone aria-hidden="true" /> Call now
          </a>
        ) : null}
      </div>
    </article>
  );
}

export default function EmergencyContacts() {
  const national = emergencyContacts.find((contact) => contact.number === "911");
  const priority = emergencyContacts.filter((contact) => contact.priority === 2);
  const responders = emergencyContacts.filter((contact) => contact.priority > 2);
  return (
    <section className="section container dm-emergency-section" id="emergency-contacts" aria-labelledby="dm-emergency-title">
      <div className="dm-section-heading">
        <div>
          <span className="eyebrow"><ShieldAlert aria-hidden="true" /> Emergency assistance</span>
          <h2 id="dm-emergency-title">Local emergency contacts</h2>
          <p className="dm-section-desc">Tell the responder your barangay, exact location, incident and number of people needing help.</p>
        </div>
      </div>
      <div className="dm-priority-contacts" aria-label="Priority emergency hotlines">
        {priority.map((contact) => <ContactCard key={contact.id} contact={contact} />)}
      </div>
      <div className="dm-responders-heading">
        <h3>Other verified responders</h3>
      </div>
      <div className="dm-responders-grid">
        {responders.map((contact) => <ContactCard key={contact.id} contact={contact} />)}
      </div>
      <details className="dm-contact-sources">
        <summary>Contact sources and verification dates</summary>
        <ul>{emergencyContacts.map((contact) => <li key={contact.id}><span>{contact.name}</span><a href={contact.sourceUrl} target="_blank" rel="noreferrer">{contact.sourceLabel} · verified {contact.verifiedOn} <ExternalLink aria-hidden="true" /></a></li>)}</ul>
      </details>
      {national && <p className="dm-national-hotline">National emergency hotline: <a href={emergencyTelephoneHref(national.number) ?? undefined}>Call 911</a> · <a href={national.sourceUrl} target="_blank" rel="noreferrer">official source <ExternalLink aria-hidden="true" /></a>. 911 routing is handled by authorized telecommunications services; BetterMC cannot confirm the answering center.</p>}
      <p className="dm-emergency-caveat">On a desktop without calling support, use the displayed number on a phone. Barangay contacts are shown only when an official number is available.</p>
    </section>
  );
}
