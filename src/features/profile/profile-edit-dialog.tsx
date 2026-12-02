import { useState, type FormEvent, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useUpdateMyProfile } from "@/features/profile/api";
import { PROFILE_ACTION } from "@/features/profile/profile-presentation";
import { profileErrorMessage } from "@/lib/profile-errors";
import {
  DEFAULT_CHARACTER_CONFIG,
  type CharacterConfig,
  type Profile,
} from "@/types/domain";

const GENDER_OPTIONS = [
  { value: "male", label: "Male" },
  { value: "female", label: "Female" },
] as const;

const REGION_OPTIONS = [
  "North America",
  "South America",
  "Europe",
  "Africa",
  "Asia",
  "Oceania",
] as const;

const CITY_OPTIONS = [
  "New York",
  "London",
  "Paris",
  "Berlin",
  "Tokyo",
  "Sydney",
  "São Paulo",
  "Lagos",
  "Mumbai",
  "Toronto",
] as const;

const PRIMARY_LANGUAGE_OPTIONS = [
  "English",
  "Spanish",
  "French",
  "German",
  "Portuguese",
  "Hindi",
  "Japanese",
  "Mandarin",
  "Arabic",
  "Russian",
] as const;

type ProfileFormState = {
  displayName: string;
  bio: string;
  dob: string;
  region: string;
  city: string;
  gender: CharacterConfig["gender"];
  skinColor: string;
  hairColor: string;
  outfitColor: string;
  primaryLanguage: string;
  languages: string;
  interests: string;
};

function toFormState(profile: Profile): ProfileFormState {
  const config = profile.characterConfig ?? DEFAULT_CHARACTER_CONFIG;

  return {
    displayName: profile.displayName,
    bio: profile.bio ?? "",
    dob: profile.dob?.slice(0, 10) ?? "",
    region: profile.region ?? "",
    city: profile.city ?? "",
    gender: config.gender,
    skinColor:
      config.skinColor ?? DEFAULT_CHARACTER_CONFIG.skinColor ?? "#f5d0a9",
    hairColor:
      config.hairColor ?? DEFAULT_CHARACTER_CONFIG.hairColor ?? "#2c1a0e",
    outfitColor:
      config.outfitColor ?? DEFAULT_CHARACTER_CONFIG.outfitColor ?? "#3b82f6",
    primaryLanguage: profile.primaryLanguage ?? "",
    languages: profile.languages.join(", "),
    interests: profile.interests.join(", "),
  };
}

function splitList(value: string) {
  return value
    .split(",")
    .map((entry) => entry.trim())
    .filter(Boolean);
}

function EditorField({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <label className="grid content-start gap-1.5 text-sm font-medium">
      {label}
      {children}
      {hint && (
        <span className="text-xs font-normal text-ink-muted">{hint}</span>
      )}
    </label>
  );
}

function EditorSection({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <fieldset className="min-w-0 space-y-3 border-b border-line pb-4 last:border-b-0 last:pb-0">
      <legend className="mb-3 text-sm font-semibold">{title}</legend>
      {children}
    </fieldset>
  );
}

function FieldOptions({
  choices,
  value,
}: {
  choices: readonly string[];
  value: string;
}) {
  return (
    <>
      <option value="">Select an option</option>
      {value && !choices.includes(value) && (
        <option value={value}>{value}</option>
      )}
      {choices.map((item) => (
        <option key={item} value={item}>
          {item}
        </option>
      ))}
    </>
  );
}

export function ProfileEditDialog({
  profile,
  children,
}: {
  profile: Profile;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(() => toFormState(profile));
  const [error, setError] = useState("");
  const updateProfile = useUpdateMyProfile();

  function changeOpen(next: boolean) {
    if (updateProfile.isPending) return;
    if (next) {
      setForm(toFormState(profile));
      setError("");
    }
    setOpen(next);
  }

  function changeField<K extends keyof ProfileFormState>(
    key: K,
    value: ProfileFormState[K],
  ) {
    setForm((previous) => ({ ...previous, [key]: value }));
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (updateProfile.isPending) return;
    const displayName = form.displayName.trim();
    const languages = splitList(form.languages);
    const interests = splitList(form.interests);
    if (!displayName || languages.length > 10 || interests.length > 10) {
      setError(
        !displayName
          ? "Enter a display name."
          : "Use up to 10 languages and 10 interests.",
      );
      return;
    }

    setError("");
    try {
      await updateProfile.mutateAsync({
        displayName,
        bio: form.bio.trim(),
        dob: form.dob || undefined,
        region: form.region,
        city: form.city,
        gender: form.gender,
        characterConfig: {
          gender: form.gender,
          skinColor: form.skinColor,
          hairColor: form.hairColor,
          outfitColor: form.outfitColor,
        },
        primaryLanguage: form.primaryLanguage,
        languages,
        interests,
      });
      setOpen(false);
    } catch (failure) {
      setError(profileErrorMessage(failure) ?? "Couldn’t save your profile. Check your details and try again.");
    }
  }

  return (
    <Dialog open={open} onOpenChange={changeOpen}>
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent className="flex max-h-[min(88dvh,44rem)] flex-col gap-0 overflow-hidden rounded-xl p-0 sm:max-w-xl sm:rounded-xl">
        <DialogHeader className="shrink-0 border-b border-line px-5 py-4 pr-16 text-left">
          <DialogTitle>Edit profile</DialogTitle>
          <DialogDescription>
            Update your identity, details, and character.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={save} className="flex min-h-0 flex-1 flex-col">
          <div className="sidebar-scrollbar min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain px-5 py-4">
            <EditorSection title="Identity">
              <EditorField label="Display name">
                <Input
                  autoComplete="nickname"
                  required
                  maxLength={80}
                  value={form.displayName}
                  onChange={(event) =>
                    changeField("displayName", event.target.value)
                  }
                />
              </EditorField>
              <EditorField
                label="Bio"
                hint={`${form.bio.length}/240 characters`}
              >
                <Textarea
                  rows={3}
                  maxLength={240}
                  value={form.bio}
                  onChange={(event) => changeField("bio", event.target.value)}
                />
              </EditorField>
            </EditorSection>

            <EditorSection title="About you">
              <div className="grid gap-3 sm:grid-cols-2">
                <EditorField label="Date of birth">
                  <Input
                    type="date"
                    autoComplete="bday"
                    value={form.dob}
                    onChange={(event) => changeField("dob", event.target.value)}
                  />
                </EditorField>
                <EditorField label="Region">
                  <Select
                    value={form.region}
                    onChange={(event) =>
                      changeField("region", event.target.value)
                    }
                  >
                    <FieldOptions
                      choices={REGION_OPTIONS}
                      value={form.region}
                    />
                  </Select>
                </EditorField>
                <EditorField label="City">
                  <Select
                    value={form.city}
                    onChange={(event) =>
                      changeField("city", event.target.value)
                    }
                  >
                    <FieldOptions choices={CITY_OPTIONS} value={form.city} />
                  </Select>
                </EditorField>
                <EditorField label="Primary language">
                  <Select
                    value={form.primaryLanguage}
                    onChange={(event) =>
                      changeField("primaryLanguage", event.target.value)
                    }
                  >
                    <FieldOptions
                      choices={PRIMARY_LANGUAGE_OPTIONS}
                      value={form.primaryLanguage}
                    />
                  </Select>
                </EditorField>
              </div>
              <EditorField
                label="Languages"
                hint="Separate up to 10 languages with commas."
              >
                <Input
                  value={form.languages}
                  onChange={(event) =>
                    changeField("languages", event.target.value)
                  }
                />
              </EditorField>
              <EditorField
                label="Interests"
                hint="Separate up to 10 interests with commas."
              >
                <Input
                  value={form.interests}
                  onChange={(event) =>
                    changeField("interests", event.target.value)
                  }
                />
              </EditorField>
            </EditorSection>

            <EditorSection title="Character">
              <EditorField label="Gender">
                <Select
                  value={form.gender}
                  onChange={(event) =>
                    changeField(
                      "gender",
                      event.target.value === "male" ? "male" : "female",
                    )
                  }
                >
                  {GENDER_OPTIONS.map((item) => (
                    <option key={item.value} value={item.value}>
                      {item.label}
                    </option>
                  ))}
                </Select>
              </EditorField>
              <div className="grid grid-cols-3 gap-3">
                {(
                  [
                    ["skinColor", "Skin"],
                    ["hairColor", "Hair"],
                    ["outfitColor", "Outfit"],
                  ] as const
                ).map(([field, label]) => (
                  <EditorField key={field} label={label}>
                    <Input
                      className="min-h-10 w-full cursor-pointer p-1"
                      type="color"
                      value={form[field]}
                      onChange={(event) =>
                        changeField(field, event.target.value)
                      }
                    />
                  </EditorField>
                ))}
              </div>
            </EditorSection>
          </div>

          <div className="shrink-0 border-t border-line bg-surface px-5 pt-3 [padding-bottom:max(0.75rem,env(safe-area-inset-bottom))]">
            {error && (
              <p className="mb-2 text-sm text-danger-ink" role="alert">
                {error}
              </p>
            )}
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                className={PROFILE_ACTION}
                disabled={updateProfile.isPending}
                onClick={() => changeOpen(false)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                size="sm"
                className={PROFILE_ACTION}
                disabled={
                  updateProfile.isPending ||
                  Object.entries(toFormState(profile)).every(
                    ([key, value]) =>
                      form[key as keyof ProfileFormState] === value,
                  )
                }
              >
                {updateProfile.isPending ? "Saving…" : "Save changes"}
              </Button>
            </div>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
