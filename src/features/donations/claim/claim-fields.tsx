import { View } from "react-native";
import { Checkbox } from "@/shared/ui/checkbox";
import { NumberField } from "@/shared/ui/number-field";
import { SelectField } from "@/shared/ui/select-field";
import { Text } from "@/shared/ui/text";
import { TextField } from "@/shared/ui/text-field";
import { amountText, unitWord } from "@/shared/utils/amount";
import { ItemFacts } from "../item-facts";
import type { ClaimFormState } from "./use-claim-form";

/** Tick what you need and say how many. */
export function ClaimFields({ claim }: { claim: ClaimFormState }) {
  const { form, left, facilities, errors, change, toggle, setQuantity } = claim;
  return (
    <View className="gap-3.5">
      <View className="gap-2">
        <Text kind="strong" role="heading" aria-level={3}>
          What do you need?
        </Text>
        {left.map((item) => {
          const pick = form.picked[item.id];
          return (
            <View
              key={item.id}
              className={`rounded-2xl px-3.5 pb-3 pt-1 web:md:rounded-xl web:md:px-3 ${pick ? "-m-px border-2 border-primary" : "border border-line bg-card"}`}
            >
              <Checkbox label={item.product} isChecked={!!pick} onChange={() => toggle(item.id)} />
              <View className="gap-2.5 pl-[30px] web:md:pl-[27px]">
                <ItemFacts item={item} />
                {pick ? (
                  <NumberField
                    label={`How many ${unitWord(2, item.unit)}`}
                    value={pick.quantity}
                    onChange={(quantity) => setQuantity(item.id, quantity)}
                    max={Math.floor(item.quantity)}
                    help={`Up to ${amountText(Math.floor(item.quantity), item.unit)}`}
                    error={errors.quantity[item.id]}
                  />
                ) : null}
              </View>
            </View>
          );
        })}
        {errors.items ? (
          <Text kind="help" tone="red" role="alert">
            {errors.items}
          </Text>
        ) : null}
      </View>
      <SelectField
        label="For facility"
        value={form.facilityId}
        options={facilities.map(({ id, name }) => ({ value: id, label: name }))}
        onChange={(facilityId) => change({ facilityId })}
        error={errors.facility}
      />
      <TextField
        label="Note"
        placeholder="Collecting on Tuesday"
        value={form.note}
        onChange={(note) => change({ note })}
        isOptional
      />
    </View>
  );
}
