"use client";

import { useRouter } from "next/navigation";
import { useLayoutEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { FlowActions } from "@/components/flow/flow-actions";
import { Button } from "@/components/ui/button";
import { Callout } from "@/components/ui/callout";
import { Icon } from "@/components/ui/icon";
import { Input } from "@/components/ui/input";
import { resetPassword } from "@/lib/api/auth";
import { errorMessage } from "@/lib/api/errors";
import { updateFlow } from "@/lib/forgot-password/flow-store";
import { useFlowGuard, type ResetFlow } from "@/lib/forgot-password/use-flow-guard";
import {
  passwordRuleMessage,
  validateConfirmPassword,
  validateNewPassword,
} from "@/lib/forgot-password/validation";

type Errors = { password?: string; confirm?: string };

/**
 * Screen C — "R-01.01C Reset Password" (+ "Passwords Don't Match").
 * The design shows plain password fields and the rules as text, so there is no
 * show/hide toggle or strength meter here. Without a verified code (the screen before) the visitor
 * is sent back to it.
 */
export function ResetPasswordForm() {
  const flow = useFlowGuard("reset");
  return flow ? <ResetPasswordFormBody flow={flow} /> : null;
}

function ResetPasswordFormBody({ flow }: { flow: ResetFlow }) {
  const router = useRouter();
  const passwordRef = useRef<HTMLInputElement>(null);
  const confirmRef = useRef<HTMLInputElement>(null);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [errors, setErrors] = useState<Errors>({});
  const [submitting, setSubmitting] = useState(false);

  // A page that is left is hidden, not unmounted (Cache Components keeps its state): the new
  // password must not stay in the form, nor a spinner, for whoever comes back with Back.
  useLayoutEffect(() => {
    return () => {
      setPassword("");
      setConfirm("");
      setErrors({});
      setSubmitting(false);
    };
  }, []);

  function handlePasswordChange(event: ChangeEvent<HTMLInputElement>) {
    const next = event.target.value;
    setPassword(next);
    // Re-check as the user types, but only fields that are already showing an error.
    setErrors((current) => ({
      password: current.password ? validateNewPassword(next) : undefined,
      confirm: current.confirm ? validateConfirmPassword(next, confirm) : undefined,
    }));
  }

  function handleConfirmChange(event: ChangeEvent<HTMLInputElement>) {
    const next = event.target.value;
    setConfirm(next);
    setErrors((current) => ({
      ...current,
      confirm: current.confirm ? validateConfirmPassword(password, next) : undefined,
    }));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;

    const nextErrors: Errors = {
      password: validateNewPassword(password),
      confirm: validateConfirmPassword(password, confirm),
    };
    setErrors(nextErrors);
    if (nextErrors.password) return passwordRef.current?.focus();
    if (nextErrors.confirm) return confirmRef.current?.focus();

    setSubmitting(true);
    try {
      await resetPassword({
        identifier: flow.mobile,
        verificationToken: flow.verificationToken,
        newPassword: password,
      });
      updateFlow({ resetComplete: true });
      // Stay in the loading state until the next screen has taken over.
      router.push("/forgot-password/success");
    } catch (failure) {
      // The form's rule matches the backend's, so this is rare: if the backend still rejects the
      // password it says why, on the password field. Anything else (400 OTP_NOT_VERIFIED when
      // the 15 minutes for using the verified code ran out, no connection …) is the backend's own
      // sentence under the last field, as the generic failure always was.
      const rule = passwordRuleMessage(failure);
      setErrors(rule ? { password: rule } : { confirm: errorMessage(failure) });
      setSubmitting(false);
      if (rule) passwordRef.current?.focus();
    }
  }

  return (
    <form
      noValidate
      onSubmit={handleSubmit}
      aria-busy={submitting}
      className="flex flex-col gap-6"
    >
      <div className="flex flex-col gap-4">
        <Input
          ref={passwordRef}
          name="password"
          type="password"
          autoComplete="new-password"
          label="New Password"
          required
          readOnly={submitting}
          value={password}
          onChange={handlePasswordChange}
          error={errors.password}
        />
        <Input
          ref={confirmRef}
          name="confirm-password"
          type="password"
          autoComplete="new-password"
          label="Confirm New Password"
          required
          readOnly={submitting}
          value={confirm}
          onChange={handleConfirmChange}
          error={errors.confirm}
        />
      </div>

      <Callout tone="info" title="Password rules">
        At least 8 characters, with a letter, a number and a symbol.
      </Callout>

      <FlowActions>
        <Button href="/forgot-password/verify" variant="outlined" shape="responsive">
          Back
        </Button>
        <Button
          type="submit"
          shape="responsive"
          iconRight={<Icon name="arrow-right-outline" />}
          loading={submitting}
          className="flex-1 lg:flex-none"
        >
          Reset Password
        </Button>
      </FlowActions>
    </form>
  );
}
