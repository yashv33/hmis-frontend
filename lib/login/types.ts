export type LoginValues = {
  /** Mobile number or email, as entered. */
  identifier: string;
  password: string;
  remember: boolean;
};

export type LoginField = "identifier" | "password";

export type LoginErrors = Partial<Record<LoginField, string>>;

/**
 * What an `onSubmit` handler resolves with. `credentialsRejected` is the "Incorrect Details" case:
 * the banner shows and both fields turn red. Any other failure (account locked, no connection …)
 * shows the banner alone, because nothing the visitor typed is known to be wrong.
 */
export type LoginResult =
  | { ok: true }
  | { ok: false; message: string; credentialsRejected?: boolean };

export type LoginSubmitHandler = (values: LoginValues) => Promise<LoginResult>;
