/** Kept apart from pdf.ts so the main bundle can check for it without loading pdf.js. */
export class PasswordRequiredError extends Error {
  incorrect: boolean
  constructor(incorrect: boolean) {
    super(incorrect ? 'Incorrect password' : 'Password required')
    this.incorrect = incorrect
  }
}

/** A problem we can explain to the user in plain words. */
export class ParseError extends Error {}
