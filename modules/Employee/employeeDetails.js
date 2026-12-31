// The details an employee gives about themselves while onboarding.
import { HttpError } from '../../utils/httpError.js';

export const PHONE_REGEX = /^\+?[0-9\s\-()]{7,20}$/;
const GENDERS = ['Female', 'Male', 'Prefer not to say'];

const isText = (max) => (value) => value.length > 0 && value.length <= max;

const isPastDate = (value) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;

    const date = new Date(`${value}T00:00:00Z`);

    // The round trip rejects dates that don't exist, like 2000-02-31
    return !Number.isNaN(date.getTime())
        && date.toISOString().slice(0, 10) === value
        && date.getUTCFullYear() >= 1900
        && date < new Date();
};

const DETAILS = {
    dateOfBirth: {
        column: 'date_of_birth',
        isValid: isPastDate,
        message: 'Enter a valid date of birth'
    },
    gender: {
        column: 'gender',
        isValid: (value) => GENDERS.includes(value),
        message: 'Choose a gender option'
    },
    homeAddress: {
        column: 'home_address',
        isValid: isText(255),
        message: 'Enter your home address, up to 255 characters'
    },
    nin: {
        column: 'nin',
        isNumber: true,
        isValid: (value) => /^\d{11}$/.test(value),
        message: 'NIN must be 11 digits'
    },
    bankName: {
        column: 'bank_name',
        isValid: isText(100),
        message: 'Enter your bank name'
    },
    bankAccountNumber: {
        column: 'bank_account_number',
        isNumber: true,
        isValid: (value) => /^\d{10}$/.test(value),
        message: 'Bank account number must be 10 digits'
    },
    bankAccountName: {
        column: 'bank_account_name',
        isValid: isText(120),
        message: 'Enter the name on your bank account'
    },
    nextOfKinName: {
        column: 'next_of_kin_name',
        isValid: isText(120),
        message: 'Enter the name of your next of kin'
    },
    nextOfKinRelationship: {
        column: 'next_of_kin_relationship',
        isValid: isText(50),
        message: 'Enter how your next of kin is related to you'
    },
    nextOfKinPhone: {
        column: 'next_of_kin_phone',
        isValid: (value) => PHONE_REGEX.test(value),
        message: 'Enter a valid phone number for your next of kin'
    }
};

// Returns { details } when everything is valid, or { problem } with the first message.
export const parseEmployeeDetails = (input) => {
    const details = {};

    for (const [field, { isNumber, isValid, message }] of Object.entries(DETAILS)) {
        const raw = input?.[field];
        const text = typeof raw === 'string' ? raw.trim() : '';
        // People often type long numbers in groups, like "1234 567 8901"
        const value = isNumber ? text.replace(/[\s-]/g, '') : text;

        if (!isValid(value)) return { problem: message };

        details[field] = value;
    }

    return { details };
};

// Column names come from the fixed list above, never from the request.
export const buildDetailsUpdate = (details) => ({
    assignments: Object.values(DETAILS).map(({ column }) => `${column} = ?`).join(', '),
    values: Object.keys(DETAILS).map((field) => details[field])
});

// Turns the database's duplicate-NIN error into one a person can act on.
export const toDetailsError = (err) => (
    err.code === 'ER_DUP_ENTRY' && err.sqlMessage?.includes('unique_employee_nin')
        ? new HttpError(409, 'This NIN is already registered in your organization. Check it, or contact HR.')
        : err
);

// For SELECTs on "employees e". The date is formatted so time zones can't shift it a day.
export const EMPLOYEE_DETAIL_FIELDS = Object.entries(DETAILS)
    .map(([field, { column }]) => (
        column === 'date_of_birth'
            ? `DATE_FORMAT(e.${column}, '%Y-%m-%d') AS ${field}`
            : `e.${column} AS ${field}`
    ))
    .join(', ');
