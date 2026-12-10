import passport from "passport";
import { Strategy as GoogleStrategy, VerifyCallback } from "passport-google-oauth20";
import config from "../../config";
import { CustomerModel } from "../customer/customer.model";

passport.use(
  new GoogleStrategy(
    {
      clientID: config.google_client_id as string,
      clientSecret: config.google_client_secret as string,
      callbackURL: config.google_callback_url as string,
    },
    async (
      _accessToken: string,
      _refreshToken: string,
      profile: passport.Profile,
      done: VerifyCallback
    ) => {
      try {
        const email = profile.emails?.[0]?.value;
        const googleId = profile.id;
        const name = profile.displayName || profile.name?.givenName || "Google User";
        const profilePicture = profile.photos?.[0]?.value;

        if (!email) {
          return done(new Error("Email not provided from Google"), false);
        }

        // Check if a customer exists with the same email but different auth provider
        const existingCustomer = await CustomerModel.findOne({ email });

        if (existingCustomer) {
          if (existingCustomer.status === "BLOCKED") {
            return done(null, false, { message: "Your account has been blocked. Please contact support." });
          }

          if (existingCustomer.auth_provider === "EMAIL_PASSWORD") {
            return done(
              null,
              false,
              { message: "This email is already registered with email/password. Please use that method to login." }
            );
          }

          if (existingCustomer.auth_provider === "GOOGLE") {
            // Update profile info if changed
            if (!existingCustomer.google_id) {
              existingCustomer.google_id = googleId;
            }
            if (profilePicture && !existingCustomer.profile_picture) {
              existingCustomer.profile_picture = profilePicture;
            }
            existingCustomer.last_login_at = new Date();
            await existingCustomer.save();
            return done(null, existingCustomer);
          }
        }

        // Create new customer with Google auth
        const newCustomer = await CustomerModel.create({
          email,
          name,
          google_id: googleId,
          auth_provider: "GOOGLE",
          profile_picture: profilePicture,
          status: "ACTIVE",
          last_login_at: new Date(),
        });

        return done(null, newCustomer);
      } catch (error: any) {
        return done(error, false);
      }
    }
  )
);

passport.serializeUser((user: any, done) => {
  done(null, user._id);
});

passport.deserializeUser(async (id: string, done) => {
  try {
    const user = await CustomerModel.findById(id);
    done(null, user);
  } catch (error) {
    done(error, null);
  }
});

export default passport;
