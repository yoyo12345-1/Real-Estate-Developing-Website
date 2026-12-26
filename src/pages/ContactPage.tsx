import React, { useState } from 'react';
import { Mail, MapPin, Phone } from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';

export function ContactPage() {
  const { settings, appUser } = useAuth();
  const [fullName, setFullName] = useState(appUser?.fullName || '');
  const [email, setEmail] = useState(appUser?.email || '');
  const [phone, setPhone] = useState(appUser?.phone || '');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fullName, email, phone, subject, message }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ type: 'err', text: data.error || 'Could not send message.' });
        return;
      }
      setFeedback({ type: 'ok', text: data.message || 'Message received.' });
      setSubject('');
      setMessage('');
    } catch {
      setFeedback({ type: 'err', text: 'Network error while sending message.' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-5 sm:px-8 py-12 sm:py-16 space-y-12">
      <div className="max-w-2xl pb-6 border-b border-[#314E52]/15">
        <p className="text-xs font-medium text-[#9B5715] mb-1">Contact Us</p>
        <h1 className="font-display text-4xl sm:text-5xl font-semibold text-[#223437]">
          Speak with our team
        </h1>
        <p className="mt-2 text-sm text-[#526568]">
          Send general questions, development inquiries, or viewing requests. Messages are saved directly for review in the Admin Dashboard.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
        <div className="lg:col-span-5 space-y-6">
          <div className="bg-[#314E52] text-[#F5EEDC] rounded-sm p-8 space-y-6">
            <h2 className="font-display text-3xl font-semibold">Office Information</h2>
            <div className="space-y-4 text-sm text-[#F5EEDC]/85">
              <div className="flex items-start gap-3">
                <MapPin className="w-4 h-4 mt-1 text-[#F2A154] shrink-0" />
                <span>{settings.office_address || '28 Mercer Row, Clerkenwell, London (Demo Address)'}</span>
              </div>
              <div className="flex items-start gap-3">
                <Phone className="w-4 h-4 mt-1 text-[#F2A154] shrink-0" />
                <span>{settings.contact_phone || '+44 (0) 20 7946 0198'}</span>
              </div>
              <div className="flex items-start gap-3">
                <Mail className="w-4 h-4 mt-1 text-[#F2A154] shrink-0" />
                <span>{settings.contact_email || 'enquiries@kestrel-estates.example'}</span>
              </div>
            </div>
            <div className="pt-4 border-t border-[#F5EEDC]/15 text-xs text-[#F5EEDC]/75">
              {settings.office_hours || 'Mon – Fri: 09:00 – 18:00 · Sat by appointment'}
            </div>
          </div>
        </div>

        <div className="lg:col-span-7 bg-[#E7E6E1] border border-[#314E52]/12 rounded-sm p-8">
          {feedback && (
            <div
              className={`mb-6 p-4 text-sm rounded-sm border ${
                feedback.type === 'ok'
                  ? 'bg-[#314E52] text-[#F5EEDC] border-[#314E52]'
                  : 'bg-[#F5EEDC] text-[#7A2E2E] border-[#7A2E2E]/40'
              }`}
            >
              {feedback.text}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="c-name" className="block text-xs font-medium text-[#526568] mb-1.5">
                  Full Name
                </label>
                <input
                  id="c-name"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full h-11 px-3 text-sm bg-[#F5EEDC] border border-[#314E52]/20 rounded-sm focus:border-[#314E52] focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="c-email" className="block text-xs font-medium text-[#526568] mb-1.5">
                  Email Address
                </label>
                <input
                  id="c-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full h-11 px-3 text-sm bg-[#F5EEDC] border border-[#314E52]/20 rounded-sm focus:border-[#314E52] focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="c-phone" className="block text-xs font-medium text-[#526568] mb-1.5">
                  Phone Number (Optional)
                </label>
                <input
                  id="c-phone"
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full h-11 px-3 text-sm bg-[#F5EEDC] border border-[#314E52]/20 rounded-sm focus:border-[#314E52] focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="c-subject" className="block text-xs font-medium text-[#526568] mb-1.5">
                  Subject
                </label>
                <input
                  id="c-subject"
                  required
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  className="w-full h-11 px-3 text-sm bg-[#F5EEDC] border border-[#314E52]/20 rounded-sm focus:border-[#314E52] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label htmlFor="c-message" className="block text-xs font-medium text-[#526568] mb-1.5">
                Message
              </label>
              <textarea
                id="c-message"
                required
                minLength={10}
                rows={5}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                className="w-full p-3 text-sm bg-[#F5EEDC] border border-[#314E52]/20 rounded-sm focus:border-[#314E52] focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={busy}
              className="px-6 h-11 text-sm font-semibold rounded-sm bg-[#F2A154] text-[#223437] hover:bg-[#DE8E40] transition-colors disabled:opacity-50"
            >
              {busy ? 'Sending…' : 'Send Message'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
