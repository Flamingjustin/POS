import { getSupabaseClient, isSupabaseConfigured } from "./supabase-client.js?v=3";

const title = document.querySelector("#authTitle");
const description = document.querySelector("#authDescription");
const message = document.querySelector("#authMessage");
const setupNote = document.querySelector("#authSetupNote");
const signInForm = document.querySelector("#signInForm");
const passwordRecoveryForm = document.querySelector("#passwordRecoveryForm");
const setPasswordForm = document.querySelector("#setPasswordForm");
const forgotPasswordButton = document.querySelector("#forgotPasswordButton");
const backToSignInButton = document.querySelector("#backToSignInButton");
const authLinkType = new URLSearchParams(location.hash.slice(1)).get("type");
const inviteLink = authLinkType === "invite";
const recoveryLink = authLinkType === "recovery";

function showMessage(text, isError = true) {
  message.textContent = text;
  message.classList.toggle("error", isError);
  message.hidden = !text;
}

async function hasTilloraRole(supabase, user) {
  const { data, error } = await supabase
    .from("user_roles")
    .select("role")
    .eq("user_id", user.id)
    .maybeSingle();
  if (error) throw error;
  return Boolean(data && ["admin", "user"].includes(data.role));
}

if (!isSupabaseConfigured) {
  setupNote.textContent =
    "Sign-in needs a Supabase project. Add its project URL and public anon or publishable key to supabase-config.js, then complete the setup in README.md.";
  setupNote.hidden = false;
  signInForm.hidden = true;
  forgotPasswordButton.hidden = true;
  passwordRecoveryForm.hidden = true;
  setPasswordForm.hidden = true;
} else {
  try {
    const supabase = await getSupabaseClient();
    const { data: { session }, error } = await supabase.auth.getSession();
    if (error) throw error;

    if (inviteLink || recoveryLink) {
      if (!session) {
        showMessage(
          inviteLink
            ? "This invitation link is invalid or expired. Ask your admin to send another one."
            : "This password reset link is invalid or expired. Request a new one.",
        );
      } else {
        signInForm.hidden = true;
        forgotPasswordButton.hidden = true;
        passwordRecoveryForm.hidden = true;
        setPasswordForm.hidden = false;
        title.textContent = recoveryLink ? "Reset your password" : "Set your password";
        description.textContent = recoveryLink
          ? "Choose a new password for your Tillora account."
          : "Choose a password to finish setting up your account.";
      }
    } else if (session) {
      if (await hasTilloraRole(supabase, session.user)) {
        location.replace("pos.html?v=9");
      } else {
        await supabase.auth.signOut();
        showMessage("This account has not been set up for Tillora. Ask your admin for an invitation.");
      }
    }

    forgotPasswordButton.addEventListener("click", () => {
      signInForm.hidden = true;
      forgotPasswordButton.hidden = true;
      passwordRecoveryForm.hidden = false;
      title.textContent = "Reset your password";
      description.textContent = "Enter your account email and we’ll send a password reset link.";
      showMessage("");
    });

    backToSignInButton.addEventListener("click", () => {
      passwordRecoveryForm.hidden = true;
      signInForm.hidden = false;
      forgotPasswordButton.hidden = false;
      title.textContent = "Welcome back";
      description.textContent = "Sign in with your Tillora account to continue.";
      showMessage("");
    });

    passwordRecoveryForm.addEventListener("submit", async (event) => {
      event.preventDefault();
      const button = passwordRecoveryForm.querySelector("button[type='submit']");
      button.disabled = true;
      showMessage("");
      try {
        const formData = new FormData(passwordRecoveryForm);
        const email = String(formData.get("email")).trim();
        const { error: recoveryError } = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: `${location.origin}${location.pathname}`,
        });
        if (recoveryError) throw recoveryError;
        showMessage("If an account exists for that email, a password reset link has been sent.", false);
      } catch (error) {
        showMessage(error.message || "Could not send a password reset link. Try again.");
      } finally {
        button.disabled = false;
      }
    });

    signInForm.addEventListener("submit", async (event) => {
      event.preventDefault();
      const button = signInForm.querySelector("button");
      button.disabled = true;
      showMessage("");
      try {
        const formData = new FormData(signInForm);
        const { data, error: signInError } = await supabase.auth.signInWithPassword({
          email: String(formData.get("email")).trim(),
          password: String(formData.get("password")),
        });
        if (signInError) throw signInError;
        if (!await hasTilloraRole(supabase, data.user)) {
          await supabase.auth.signOut();
          throw new Error("This account has not been set up for Tillora. Ask your admin for an invitation.");
        }
        location.replace("pos.html?v=9");
      } catch (error) {
        showMessage(error.message || "Could not sign in. Try again.");
      } finally {
        button.disabled = false;
      }
    });

    setPasswordForm.addEventListener("submit", async (event) => {
      event.preventDefault();
      const button = setPasswordForm.querySelector("button");
      button.disabled = true;
      showMessage("");
      try {
        const formData = new FormData(setPasswordForm);
        const password = String(formData.get("password"));
        if (password !== String(formData.get("confirmPassword"))) {
          throw new Error("The passwords do not match.");
        }
        const { error: updateError } = await supabase.auth.updateUser({ password });
        if (updateError) throw updateError;
        history.replaceState(null, "", location.pathname);
        showMessage("Password saved. Opening the POS…", false);
        location.replace("pos.html?v=9");
      } catch (error) {
        showMessage(error.message || "Could not set your password. Try again.");
      } finally {
        button.disabled = false;
      }
    });
  } catch (error) {
    showMessage(error.message || "Could not connect to Supabase.");
  }
}
