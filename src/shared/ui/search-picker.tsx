import { keepPreviousData, useQuery, type QueryKey } from "@tanstack/react-query";
import { useId, useRef, useState } from "react";
import { ActivityIndicator, Pressable, TextInput, View } from "react-native";
import { toAppError } from "@/lib/app-error";
import { useDebounced } from "@/shared/hooks/use-debounced";
import { useLayout } from "@/shared/layout/use-layout";
import { useTheme } from "@/shared/theme/use-theme";
import { Button } from "./button";
import { CELL_BOX, focusCell, stepInTable } from "./cell-keys";
import { DropPanel } from "./drop-panel";
import { Field, FieldBox, INPUT_CLASS, type FieldText } from "./field";
import { FieldTrigger } from "./field-trigger";
import { Icon } from "./icon";
import { OptionList, optionId, type Option } from "./options";
import { SearchField } from "./search-field";
import { Text } from "./text";
import { webProps } from "./web-props";

const MIN_LETTERS = 2;

interface SearchPickerProps<O extends Option> extends FieldText {
  value: Option | null;
  onChange: (value: O | null) => void;
  /** Looks up the rows for what was typed. */
  search: (text: string, signal: AbortSignal) => Promise<O[]>;
  searchKey: QueryKey;
  /** Lets people use words that aren't in the list. */
  onUseTyped?: (text: string) => void;
  placeholder: string;
  /** What to do when nothing matches. */
  nothingHint?: string;
  /**
   * In a table people type in, on a PC. `next` is the column Tab goes to: in the last row it only
   * appears once this one is filled in.
   * It can't be emptied there: that is what the bin is for.
   */
  cell?: { row: number; column: string; next?: string };
}

/** Pick one from a long list by typing, such as a medicine or a facility. */
export function SearchPicker<O extends Option>(props: SearchPickerProps<O>) {
  return useLayout() === "phone" ? <PhonePicker {...props} /> : <PcPicker {...props} />;
}

function useSearch<O extends Option>({ search, searchKey }: SearchPickerProps<O>, typed: string, isOpen: boolean) {
  const text = useDebounced(typed.trim());
  const isLongEnough = typed.trim().length >= MIN_LETTERS;
  const query = useQuery({
    queryKey: [...searchKey, text],
    queryFn: ({ signal }) => search(text, signal),
    enabled: isOpen && text.length >= MIN_LETTERS,
    // The rows for "amox" stay up while "amoxi" loads, instead of blinking.
    placeholderData: keepPreviousData,
  });
  return {
    options: isLongEnough ? (query.data ?? []) : [],
    isLongEnough,
    isSearching: isLongEnough && (query.isFetching || text !== typed.trim()),
    error: query.error ? toAppError(query.error) : null,
    retry: () => void query.refetch(),
  };
}

interface ResultsProps<O extends Option> {
  id: string;
  picker: SearchPickerProps<O>;
  typed: string;
  active: number;
  results: ReturnType<typeof useSearch<O>>;
  onChoose: (option: O) => void;
  onUseTyped: () => void;
}

function Results<O extends Option>({ id, picker, typed, active, results, onChoose, onUseTyped }: ResultsProps<O>) {
  const { colors } = useTheme();
  const { options, isLongEnough, isSearching, error, retry } = results;
  const line = "px-5 py-4 web:md:px-3.5 web:md:py-3";

  if (!isLongEnough) {
    return (
      <Text tone="faint" className={line}>
        Type at least {MIN_LETTERS} letters.
      </Text>
    );
  }
  if (error) {
    return (
      <View className={`items-start gap-2 ${line}`}>
        <Text role="alert">{error.message}</Text>
        <Button kind="outline" label="Try again" onPress={retry} />
      </View>
    );
  }
  return (
    <>
      <OptionList
        id={id}
        label={picker.label}
        options={options}
        value={picker.value?.value ?? null}
        active={active}
        onChoose={({ value }) => {
          const option = options.find((one) => one.value === value);
          if (option) onChoose(option);
        }}
      />
      {options.length ? null : isSearching ? (
        <View className={`flex-row items-center gap-2 ${line}`}>
          <ActivityIndicator size="small" color={colors.primary} />
          <Text tone="faint">Searching</Text>
        </View>
      ) : (
        <Text tone="faint" className={line}>
          Nothing matches “{typed.trim()}”.{picker.nothingHint ? ` ${picker.nothingHint}` : ""}
        </Text>
      )}
      {picker.onUseTyped && !isSearching ? (
        <View className="border-t border-line p-1 px-3 web:md:px-1">
          <Button kind="plain" icon="plus" label={`Use “${typed.trim()}”`} onPress={onUseTyped} />
        </View>
      ) : null}
    </>
  );
}

function PhonePicker<O extends Option>(props: SearchPickerProps<O>) {
  const id = useId();
  const messageId = `${id}-message`;
  const anchor = useRef<View>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [typed, setTyped] = useState("");
  const results = useSearch(props, typed, isOpen);
  const close = () => {
    setIsOpen(false);
    setTyped("");
  };

  return (
    <Field {...fieldText(props)} messageId={messageId}>
      <FieldTrigger
        ref={anchor}
        label={props.label}
        value={props.value?.label ?? ""}
        placeholder={props.placeholder}
        icon="magnify"
        hint={props.error || props.help}
        hasError={!!props.error}
        isOpen={isOpen}
        panel="dialog"
        onPress={() => setIsOpen(true)}
      />
      <DropPanel title={props.label} isOpen={isOpen} onClose={close} anchor={anchor} isTall>
        <View className="px-4 pb-2">
          <SearchField label={props.placeholder} value={typed} onChange={setTyped} isAutoFocused />
        </View>
        <Results
          id={id}
          picker={props}
          typed={typed}
          active={-1}
          results={results}
          onChoose={(option) => {
            props.onChange(option);
            close();
          }}
          onUseTyped={() => {
            props.onUseTyped?.(typed.trim());
            close();
          }}
        />
      </DropPanel>
    </Field>
  );
}

function PcPicker<O extends Option>(props: SearchPickerProps<O>) {
  const { colors } = useTheme();
  const id = useId();
  const messageId = `${id}-message`;
  const anchor = useRef<View>(null);
  const [isFocused, setIsFocused] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  // null while the chosen value is shown and nothing is being typed.
  const [typed, setTyped] = useState<string | null>(null);
  const [active, setActive] = useState(0);
  const results = useSearch(props, typed ?? "", isOpen);
  const { options } = results;
  const { cell } = props;

  const finish = () => {
    setIsOpen(false);
    setTyped(null);
  };
  const choose = (option: O) => {
    props.onChange(option);
    finish();
  };
  const acceptTyped = () => {
    const words = (typed ?? "").trim();
    const same = options.find((option) => option.label.toLowerCase() === words.toLowerCase());
    if (same) props.onChange(same);
    else props.onUseTyped?.(words);
    finish();
  };

  return (
    <Field {...fieldText(props)} messageId={messageId}>
      <View ref={anchor}>
        <FieldBox isFocused={isFocused} hasError={!!props.error} className={cell ? CELL_BOX : undefined}>
          {cell ? null : <Icon name="magnify" size={18} tone="faint" />}
          <TextInput
            value={typed ?? props.value?.label ?? ""}
            onChangeText={(text) => {
              setTyped(text);
              setActive(0);
              setIsOpen(!!text.trim());
              if (!text && !cell) props.onChange(null);
            }}
            onFocus={() => setIsFocused(true)}
            onBlur={() => {
              setIsFocused(false);
              // Going on to the next field keeps the words, where any words will do.
              if (props.onUseTyped && typed?.trim()) acceptTyped();
              else finish();
            }}
            role="combobox"
            aria-label={props.label}
            aria-expanded={isOpen}
            placeholder={props.placeholder}
            placeholderTextColor={colors.faint}
            selectTextOnFocus={!!cell}
            autoCorrect={false}
            className={INPUT_CLASS}
            {...webProps({
              "aria-autocomplete": "list",
              "aria-controls": isOpen ? id : undefined,
              "aria-activedescendant": isOpen && options[active] ? optionId(id, active) : undefined,
              "aria-describedby": props.error || props.help ? messageId : undefined,
              "aria-invalid": props.error ? true : undefined,
              dataSet: cell ? { cell: `${cell.row}:${cell.column}` } : undefined,
              onKeyPress: (event) => {
                if (event.key === "Tab" && !event.shiftKey && cell?.next && props.onUseTyped && typed?.trim()) {
                  event.preventDefault();
                  acceptTyped();
                  const { row, next } = cell;
                  setTimeout(() => focusCell(row, next));
                  return;
                }
                if (!isOpen) {
                  if (cell) stepInTable(event, cell.row, cell.column);
                  return;
                }
                if (event.key === "ArrowDown") setActive(Math.min(active + 1, options.length - 1));
                else if (event.key === "ArrowUp") setActive(Math.max(active - 1, 0));
                else if (event.key === "Enter" && options[active]) choose(options[active]);
                else if (event.key === "Enter" && props.onUseTyped && !results.isSearching) acceptTyped();
                else return;
                event.preventDefault();
              },
            })}
          />
          {typed !== null && results.isSearching ? <ActivityIndicator size={16} color={colors.faint} /> : null}
          {props.value && typed === null && !cell ? (
            <Pressable
              role="button"
              aria-label={`Clear ${props.label}`}
              onPress={() => props.onChange(null)}
              className="h-7 w-7 items-center justify-center rounded-md hover:bg-sunken"
            >
              <Icon name="close" size={16} />
            </Pressable>
          ) : null}
        </FieldBox>
      </View>
      <DropPanel title={props.label} isOpen={isOpen} onClose={finish} anchor={anchor} minWidth={280} id={`${id}-panel`}>
        <Results
          id={id}
          picker={props}
          typed={typed ?? ""}
          active={active}
          results={results}
          onChoose={choose}
          onUseTyped={acceptTyped}
        />
      </DropPanel>
    </Field>
  );
}

function fieldText({ label, isLabelHidden, help, error, isOptional }: FieldText): FieldText {
  return { label, isLabelHidden, help, error, isOptional };
}
