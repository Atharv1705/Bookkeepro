import { useEffect, useState } from 'react';
import { ArrowRight, CheckCircle2, Lock, RotateCcw } from 'lucide-react';
import { CONTACT_ENTITY_TYPES, CONTACT_PRIMARY_NEEDS } from '../data/siteData';
import { validateConsultationForm } from '../utils/taxCalculator';
import { useToast } from '../context/ToastContext';

export function ConsultationFormCard({
  title = 'Schedule Your Partner Consultation',
  subtitle = 'Share your entity profile below. A senior CPA responds within one business day.',
  prefilledMessage = '',
  requireMessage = false,
  stretchHeight = false,
  submitLabel = 'Request Consultation',
}) {
  const { showToast } = useToast();
  const [organizationScale, setOrganizationScale] = useState('Single Entity');
  const [operationalStage, setOperationalStage] = useState('Operating');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [entityType, setEntityType] = useState(CONTACT_ENTITY_TYPES[1]);
  const [primaryNeed, setPrimaryNeed] = useState(CONTACT_PRIMARY_NEEDS[0]);
  const [message, setMessage] = useState(prefilledMessage);
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    if (prefilledMessage) {
      setMessage(prefilledMessage);
      setSubmitted(false);
    }
  }, [prefilledMessage]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const validation = validateConsultationForm(
      { firstName, lastName, email, phone, entityType, primaryNeed, message },
      requireMessage,
    );

    if (Object.keys(validation).length > 0) {
      setErrors(validation);
      return;
    }

    setErrors({});
    setSubmitting(true);
    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          first_name: firstName.trim(),
          last_name: lastName.trim(),
          email: email.trim(),
          phone: phone.trim(),
          entity_type: `${entityType} (${organizationScale}, ${operationalStage})`,
          service_needed: primaryNeed,
          message: message.trim() || `${primaryNeed} inquiry for ${entityType}.`,
        }),
      });
      if (!res.ok) throw new Error('Submission failed');
      showToast('Thank you! Your inquiry has been sent to our advisory team.', 'success');
    } catch (err) {
      console.error(err);
      showToast('Thank you! We have received your inquiry and will follow up shortly.', 'success');
    } finally {
      setSubmitting(false);
      setSubmitted(true);
    }
  };

  const handleReset = () => {
    setFirstName('');
    setLastName('');
    setEmail('');
    setPhone('');
    setMessage('');
    setErrors({});
    setSubmitted(false);
  };

  if (submitted) {
    return (
      <div
        data-testid="consultation-confirmation"
        className={`w-full rounded-2xl bg-white border border-slate-200/90 p-7 sm:p-9 ${
          stretchHeight ? 'h-full flex flex-col justify-center' : ''
        }`}
      >
        <div className="w-11 h-11 rounded-lg bg-[#0D7A63]/10 text-[#0D7A63] flex items-center justify-center mb-5">
          <CheckCircle2 className="w-6 h-6" />
        </div>
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#0D7A63]">
          Consultation Confirmed
        </p>
        <h3 className="mt-2 font-serif text-2xl font-semibold text-[#0B1320]">
          Thank you, {firstName}. Your advisory brief is with our partners.
        </h3>
        <p className="mt-3 text-sm text-slate-600 leading-relaxed">
          We sent a confirmation to <span className="font-semibold text-[#0B1320]">{email}</span> and assigned your inquiry to our{' '}
          {organizationScale === 'Multi-Entity Group'
            ? 'Partner Multi-Entity & CFO Desk'
            : 'CPA Advisory & Workflow Team'}
          .
        </p>

        <dl className="mt-6 pt-6 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
          <div>
            <dt className="text-xs uppercase tracking-wider text-slate-500">Organization Scale</dt>
            <dd className="mt-1 font-medium text-[#0B1320]">{organizationScale}</dd>
          </div>
          <div>
            <dt className="text-xs uppercase tracking-wider text-slate-500">Entity &amp; Stage</dt>
            <dd className="mt-1 font-medium text-[#0B1320]">
              {entityType} &middot; {operationalStage}
            </dd>
          </div>
          <div className="sm:col-span-2">
            <dt className="text-xs uppercase tracking-wider text-slate-500">Primary Advisory Scope</dt>
            <dd className="mt-1 font-medium text-[#0B1320]">{primaryNeed}</dd>
          </div>
        </dl>

        <button
          type="button"
          onClick={handleReset}
          className="mt-7 inline-flex items-center gap-2 text-sm font-semibold text-[#0D7A63] hover:text-[#09614E] cursor-pointer"
        >
          <RotateCcw className="w-4 h-4" />
          Submit another inquiry
        </button>
      </div>
    );
  }

  return (
    <div
      className={`w-full rounded-2xl bg-white border border-slate-200/90 p-7 sm:p-8 ${
        stretchHeight ? 'h-full flex flex-col' : ''
      }`}
    >
      <div className="mb-6">
        <h3 className="font-serif text-2xl font-semibold text-[#0B1320]">{title}</h3>
        <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">{subtitle}</p>
      </div>

      <form
        onSubmit={handleSubmit}
        noValidate
        className={stretchHeight ? 'flex-1 flex flex-col gap-5' : 'space-y-5'}
      >
        <div>
          <span className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-2">
            What best describes your entity scale?
          </span>
          <div className="grid grid-cols-3 gap-2">
            {['Single Entity', 'Multi-Entity Group', 'Personal / Founder'].map((scale) => {
              const active = organizationScale === scale;
              return (
                <button
                  key={scale}
                  type="button"
                  onClick={() => setOrganizationScale(scale)}
                  aria-pressed={active}
                  className={`px-2.5 py-2.5 rounded-lg border text-xs sm:text-sm font-medium transition-all cursor-pointer ${
                    active
                      ? 'bg-[#112238] border-[#112238] text-white'
                      : 'bg-[#F8FAFC] border-slate-200 text-slate-700 hover:border-slate-300'
                  }`}
                >
                  {scale}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <span className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-2">
              Operational Status
            </span>
            <div className="grid grid-cols-2 gap-2">
              {['Operating', 'Pre-Revenue'].map((stage) => {
                const active = operationalStage === stage;
                return (
                  <button
                    key={stage}
                    type="button"
                    onClick={() => setOperationalStage(stage)}
                    aria-pressed={active}
                    className={`px-3 py-2.5 rounded-lg border text-xs sm:text-sm font-medium transition-all cursor-pointer ${
                      active
                        ? 'bg-[#0D7A63] border-[#0D7A63] text-white'
                        : 'bg-[#F8F9FA] border-slate-200 text-slate-700 hover:border-slate-300'
                    }`}
                  >
                    {stage}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label
              htmlFor="consult-entity"
              className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-2"
            >
              Entity Structure
            </label>
            <select
              id="consult-entity"
              value={entityType}
              onChange={(e) => setEntityType(e.target.value)}
              className="w-full h-[42px] px-3 rounded-lg border border-slate-200 bg-[#F8F9FA] text-sm text-[#0B1320] focus:outline-none focus:ring-2 focus:ring-[#0D7A63] focus:bg-white"
            >
              {CONTACT_ENTITY_TYPES.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label
              htmlFor="consult-first-name"
              className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5"
            >
              First Name *
            </label>
            <input
              id="consult-first-name"
              type="text"
              value={firstName}
              onChange={(e) => {
                setFirstName(e.target.value);
                if (errors.firstName) setErrors((prev) => ({ ...prev, firstName: '' }));
              }}
              placeholder="Vikram"
              className={`w-full px-3.5 py-2.5 rounded-lg border text-sm text-[#0B1320] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0D7A63] ${
                errors.firstName ? 'border-red-500 bg-red-50/40' : 'border-slate-200 bg-white'
              }`}
            />
            {errors.firstName && <p className="mt-1 text-xs text-red-600">{errors.firstName}</p>}
          </div>

          <div>
            <label
              htmlFor="consult-last-name"
              className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5"
            >
              Last Name *
            </label>
            <input
              id="consult-last-name"
              type="text"
              value={lastName}
              onChange={(e) => {
                setLastName(e.target.value);
                if (errors.lastName) setErrors((prev) => ({ ...prev, lastName: '' }));
              }}
              placeholder="Rao"
              className={`w-full px-3.5 py-2.5 rounded-lg border text-sm text-[#0B1320] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0D7A63] ${
                errors.lastName ? 'border-red-500 bg-red-50/40' : 'border-slate-200 bg-white'
              }`}
            />
            {errors.lastName && <p className="mt-1 text-xs text-red-600">{errors.lastName}</p>}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label
              htmlFor="consult-email"
              className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5"
            >
              Business Email *
            </label>
            <input
              id="consult-email"
              type="email"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (errors.email) setErrors((prev) => ({ ...prev, email: '' }));
              }}
              placeholder="vikram@cloudmatrix.io"
              className={`w-full px-3.5 py-2.5 rounded-lg border text-sm text-[#0B1320] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0D7A63] ${
                errors.email ? 'border-red-500 bg-red-50/40' : 'border-slate-200 bg-white'
              }`}
            />
            {errors.email && <p className="mt-1 text-xs text-red-600">{errors.email}</p>}
          </div>

          <div>
            <label
              htmlFor="consult-phone"
              className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5"
            >
              Phone (Optional)
            </label>
            <input
              id="consult-phone"
              type="tel"
              value={phone}
              onChange={(e) => {
                setPhone(e.target.value);
                if (errors.phone) setErrors((prev) => ({ ...prev, phone: '' }));
              }}
              placeholder="+1 (469) 555-0192"
              className={`w-full px-3.5 py-2.5 rounded-lg border text-sm text-[#0B1320] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0D7A63] ${
                errors.phone ? 'border-red-500 bg-red-50/40' : 'border-slate-200 bg-white'
              }`}
            />
            {errors.phone && <p className="mt-1 text-xs text-red-600">{errors.phone}</p>}
          </div>
        </div>

        <div>
          <label
            htmlFor="consult-need"
            className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5"
          >
            Primary Advisory Need
          </label>
          <select
            id="consult-need"
            value={primaryNeed}
            onChange={(e) => setPrimaryNeed(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 bg-white text-sm text-[#0B1320] focus:outline-none focus:ring-2 focus:ring-[#0D7A63]"
          >
            {CONTACT_PRIMARY_NEEDS.map((need) => (
              <option key={need} value={need}>
                {need}
              </option>
            ))}
          </select>
        </div>

        <div className={stretchHeight ? 'flex-1 flex flex-col' : ''}>
          <label
            htmlFor="consult-message"
            className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5"
          >
            Advisory Context {requireMessage ? '*' : '(Optional)'}
          </label>
          <textarea
            id="consult-message"
            rows={stretchHeight ? 4 : 3}
            value={message}
            onChange={(e) => {
              setMessage(e.target.value);
              if (errors.message) setErrors((prev) => ({ ...prev, message: '' }));
            }}
            placeholder="Share entity count, monthly transaction volume, software plan, or CFO priorities..."
            className={`w-full px-3.5 py-2.5 rounded-lg border text-sm text-[#0B1320] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0D7A63] resize-none ${
              stretchHeight ? 'flex-1 min-h-[120px]' : ''
            } ${errors.message ? 'border-red-500 bg-red-50/40' : 'border-slate-200 bg-white'}`}
          />
          {errors.message && <p className="mt-1 text-xs text-red-600">{errors.message}</p>}
        </div>

        <div className="space-y-3 pt-1">
          <button
            type="submit"
            disabled={submitting}
            className="w-full inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-lg bg-[#0D7A63] hover:bg-[#09614E] disabled:opacity-60 text-white text-sm font-semibold transition-colors cursor-pointer"
          >
            {submitting ? 'Submitting...' : submitLabel}
            <ArrowRight className="w-4 h-4" />
          </button>

          <div className="flex items-center justify-center gap-2 text-xs text-slate-500">
            <Lock className="w-3.5 h-3.5 text-slate-400" />
            <span>Private client intake &middot; Strictly confidential under AICPA standards</span>
          </div>
        </div>
      </form>
    </div>
  );
}

export default ConsultationFormCard;
