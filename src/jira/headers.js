export const READ_HEADERS = Object.freeze({
  Accept: 'application/json',
  'Accept-Language': 'en',
  // Jira otherwise allows the user's profile language to override this header.
  'X-Force-Accept-Language': 'true',
});

export const JSON_HEADERS = Object.freeze({ ...READ_HEADERS, 'Content-Type': 'application/json' });
