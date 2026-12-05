import { useEffect, useMemo, useState } from "react";
import { Select } from "@/components/ui/select";

const REGIONS = ["Africa", "Asia", "Europe", "North America", "South America", "Oceania", "Polar"];
const locationFields = ["region", "country", "state", "city"] as const;
export type ProfileLocation = Record<(typeof locationFields)[number], string>;
type LocationData = typeof import("@tansuasici/country-state-city").CountryStateCity;

function countryRegion(country: { region: string; subregion: string }) {
  if (country.region !== "Americas") return country.region;
  return country.subregion === "South America" ? "South America" : "North America";
}

function rows<T>(result: T[] | string | undefined): T[] {
  return Array.isArray(result) ? result : [];
}

export function ProfileLocationFields({
  value, onChange, requireRegion = false,
}: {
  value: ProfileLocation;
  onChange: (location: ProfileLocation) => void;
  requireRegion?: boolean;
}) {
  const [data, setData] = useState<LocationData>();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    void import("@tansuasici/country-state-city").then(
      (module) => { if (active) setData(() => module.CountryStateCity); },
      () => { if (active) setFailed(true); },
    );
    return () => { active = false; };
  }, []);

  const countries = useMemo(() => rows(data?.getAllCountries()).filter(
    (country) => countryRegion(country) === value.region,
  ), [data, value.region]);
  const country = countries.find(({ name }) => name === value.country);
  const states = useMemo(() => country ? rows(data?.getStatesByCountryId(country.id)) : [], [data, country]);
  const state = states.find(({ name }) => name === value.state);
  const cities = useMemo(() => {
    if (state) return rows(data?.getCitiesByStateId(state.id));
    if (country && states.length === 0) return rows(data?.getCitiesByCountryId(country.id));
    return [];
  }, [data, country, state, states]);

  function change(field: keyof ProfileLocation, selected: string) {
    const next = { ...value, [field]: selected };
    for (const dependent of locationFields.slice(locationFields.indexOf(field) + 1)) {
      next[dependent] = "";
    }
    onChange(next);
  }

  const fields = [
    { key: "region", label: "Region", options: REGIONS, disabled: !data },
    { key: "country", label: "Country", options: countries.map(({ name }) => name), disabled: !countries.length },
    { key: "state", label: "State / province", options: states.map(({ name }) => name), disabled: !states.length },
    { key: "city", label: "City", options: cities.map(({ name }) => name), disabled: !cities.length },
  ] as const;

  return (
    <>
      {fields.map(({ key, label, options, disabled }) => {
        const choices = [...new Set(options)].sort((a, b) => a.localeCompare(b));
        return (
          <label key={key} className="grid min-w-0 content-start gap-1.5 text-sm font-medium">
            {label}
            <Select
              disabled={disabled}
              required={key === "region" && requireRegion}
              value={value[key]}
              onChange={(event) => change(key, event.target.value)}
            >
              <option value="">Select {label.toLowerCase()}</option>
              {value[key] && !choices.includes(value[key]) && (
                <option value={value[key]}>{value[key]}</option>
              )}
              {choices.map((option) => <option key={option}>{option}</option>)}
            </Select>
          </label>
        );
      })}
      {!data && (
        <p role={failed ? "alert" : "status"} className="text-sm text-ink-muted sm:col-span-2">
          {failed ? "Location options could not load. Reopen this form to try again." : "Loading location options…"}
        </p>
      )}
    </>
  );
}
