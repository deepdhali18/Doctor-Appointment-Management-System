const reasons = {
  appointment: {
    approve: [
      'Appointment confirmed.',
      'Please arrive 10 minutes before your slot.',
      'Please bring your previous prescriptions and reports.',
      'Approved as scheduled. Contact the clinic for any changes.',
    ],
    reject: [
      'Doctor is not available at the requested time.',
      'The requested slot is already booked.',
      'Incomplete patient or medical details.',
      'Duplicate appointment request.',
      'Doctor is on leave on the requested date.',
      'Please book with another doctor or choose a different slot.',
    ],
    cancel: [
      'Change of plans.',
      'No longer need the appointment.',
      'Booked by mistake.',
      'Unable to attend at the scheduled time.',
      'Emergency.',
      'Found another doctor.',
      'Doctor or date changed.',
    ],
  },
  application: {
    approve: [
      'Application approved. Welcome to the team.',
      'Approved. Your profile is now visible to patients.',
      'Approved. Please keep your available days up to date.',
      'Approved. Ensure your fees and schedule details are accurate.',
    ],
    reject: [
      'Registration number could not be verified.',
      'Application details are incomplete.',
      'Qualifications or specialization do not meet the requirements.',
      'Duplicate application already on record.',
      'Available days or fee details are missing or incorrect.',
      'Please reapply with the correct registration number and details.',
    ],
  },
  account: {
    selfDeactivate: {
      user: [
        'Taking a break from the app.',
        'No longer need appointments right now.',
        'Privacy concerns.',
        'Created this account by mistake.',
        'Switching to another service.',
        'Temporary break from treatment planning.',
      ],
      doctor: [
        'On leave or sabbatical.',
        'Temporarily unavailable for online consultations.',
        'Reducing my patient load.',
        'Switching to another platform.',
        'Taking a break from the app.',
        'Personal reasons.',
      ],
    },
    selfDelete: {
      user: [
        'No longer need this account.',
        'Created this account by mistake.',
        'Privacy concerns.',
        'Switching to another service.',
        'Received poor experience.',
      ],
      doctor: [
        'No longer practising online.',
        'Switching to another platform.',
        'Created this profile by mistake.',
        'Privacy concerns.',
        'Received poor experience.',
      ],
    },
    adminDeactivate: {
      user: [
        'Violation of terms of service.',
        'Repeated no-shows for scheduled appointments.',
        'Inappropriate behaviour reported by doctors or staff.',
        'Fraudulent or misleading account information.',
        'Spam or misuse of the booking system.',
        'Account inactive for a long period.',
      ],
      doctor: [
        'Medical registration could not be verified.',
        'Violation of terms of service.',
        'Repeated complaints from patients.',
        'Unprofessional conduct reported by patients.',
        'Fraudulent or misleading profile information.',
        'Account inactive for a long period.',
      ],
    },
    adminActivate: {
      user: [
        'Appeal reviewed and account restored.',
        'Deactivation reason no longer applies.',
        'Account reviewed and cleared.',
        'Temporary suspension completed.',
        'Requested by the account holder.',
        'Administrative error corrected.',
      ],
      doctor: [
        'Medical registration verified after review.',
        'Appeal reviewed and account restored.',
        'Deactivation reason no longer applies.',
        'Temporary suspension completed.',
        'Requested by the doctor.',
        'Administrative error corrected.',
      ],
    },
    adminDelete: {
      user: [
        'Fake or duplicate account.',
        'Violation of terms of service.',
        'Fraudulent or misleading information.',
        'Spam or misuse of the booking system.',
        'Requested by the account holder.',
      ],
      doctor: [
        'Fake or duplicate doctor profile.',
        'Medical registration could not be verified.',
        'Violation of terms of service.',
        'Repeated complaints from patients.',
        'Requested by the doctor.',
      ],
    },
  },
};

module.exports = reasons;
