const REVENUE_BASE_SAVINGS = {
  under250k: 10500,
  '250k-750k': 24500,
  '750k-2m': 47750,
  '2m-5m+': 80625,
};

const ENTITY_MULTIPLIER = {
  llc: 0.72,
  scorp: 0.92,
  ccorp: 1.0,
  partnership: 1.04,
};

const AI_CFO_WORKFLOW_BONUS = 6500;

export function calculateTaxMitigation(input) {
  const base = REVENUE_BASE_SAVINGS[input.revenueTier];
  const multiplier = ENTITY_MULTIPLIER[input.entity] ?? 0.92;
  const taxSavings = Math.round(base * multiplier);
  const estimatedSavings = taxSavings + (input.includeCfoAutomation ? AI_CFO_WORKFLOW_BONUS : 0);

  let strategyFocus;
  if (input.includeCfoAutomation) {
    strategyFocus = 'AI Bookkeeping Workflows + Fractional CFO Subscription';
  } else if (input.entity === 'ccorp') {
    strategyFocus = 'Section 1202 QSBS Stock Structuring + R&D Tax Credit Offset';
  } else if (input.revenueTier === '2m-5m+') {
    strategyFocus = 'Pass-Through Entity Tax (PTET) Election + Quarterly Close Cadence';
  } else {
    strategyFocus = 'S-Corp Election + Automated Document Collection Portal';
  }

  const complianceBadge = input.includeCfoAutomation
    ? '90% faster monthly close + CFO reporting'
    : 'Audit-ready quarterly accounting workflows';

  return {
    estimatedSavings,
    formattedSavings: `$${estimatedSavings.toLocaleString('en-US')}`,
    strategyFocus,
    complianceBadge,
  };
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateConsultationForm(values, requireMessage = false) {
  const errors = {};

  if (!values.firstName.trim()) {
    errors.firstName = 'First name is required.';
  }
  if (!values.lastName.trim()) {
    errors.lastName = 'Last name is required.';
  }
  if (!values.email.trim()) {
    errors.email = 'Business email address is required.';
  } else if (!EMAIL_PATTERN.test(values.email.trim())) {
    errors.email = 'Please enter a valid email address.';
  }
  if (values.phone.trim() && values.phone.replace(/[^\d]/g, '').length < 7) {
    errors.phone = 'Please enter a valid phone number.';
  }
  if (requireMessage && !values.message.trim()) {
    errors.message = 'Please share a brief overview of how we can help.';
  }

  return errors;
}
