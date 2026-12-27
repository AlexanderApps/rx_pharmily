import { useId, useRef, useState, type Ref } from "react";
import { Pressable, View } from "react-native";
import { DropPanel } from "./drop-panel";
import { Icon, type IconName } from "./icon";
import { Text } from "./text";
import { webProps, type WebKey } from "./web-props";

export interface MenuItem {
  label: string;
  icon: IconName;
  onPress: () => void;
  /** Deleting and the like. Put it last. */
  isDanger?: boolean;
}

interface MenuButtonProps {
  /** What the menu is for, such as "RFQ-0241". Also the sheet's title on a phone. */
  label: string;
  items: MenuItem[];
  /** Instead of the three dots, for a menu of its own, such as what can be added. */
  icon?: IconName;
  /** What the button says to a screen reader. "More for RFQ-0241" when left out. */
  buttonLabel?: string;
  /** On the left of what it belongs to, so it opens to the right. */
  isAtStart?: boolean;
}

/** The three dots: everything else that can be done with one record. */
export function MenuButton({ label, items, icon = "dots-horizontal", buttonLabel = `More for ${label}`, isAtStart = false }: MenuButtonProps) {
  const id = useId();
  const anchor = useRef<View>(null);
  const enter = useRef(false);
  const [isOpen, setIsOpen] = useState(false);
  const [active, setActive] = useState(-1);

  const open = (at: number) => {
    setActive(at);
    setIsOpen(true);
  };
  const close = () => setIsOpen(false);
  const run = (item: MenuItem | undefined) => {
    close();
    item?.onPress();
  };

  const onKey = (event: WebKey) => {
    const { key } = event;
    if (key === "Enter") enter.current = true;
    if (key === "Tab") close();
    if (key !== "ArrowDown" && key !== "ArrowUp") return;
    event.preventDefault();
    if (!isOpen) return open(0);
    const step = key === "ArrowDown" ? 1 : -1;
    setActive((active + step + items.length) % items.length);
  };

  const onPress = () => {
    const byKey = enter.current;
    enter.current = false;
    if (!isOpen) open(byKey ? 0 : -1);
    else if (byKey) run(items[active]);
    else close();
  };

  return (
    <View>
      <Dots
        ref={anchor}
        label={buttonLabel}
        icon={icon}
        isOpen={isOpen}
        menuId={id}
        activeId={active >= 0 ? `${id}-${active}` : undefined}
        onPress={onPress}
        onKey={onKey}
      />
      <DropPanel title={label} isOpen={isOpen} onClose={close} anchor={anchor} minWidth={isAtStart ? 260 : 210} isAtEnd={!isAtStart} id={`${id}-panel`}>
        <View nativeID={id} aria-label={label} className="web:md:p-1" {...webProps({ role: "menu" })}>
          {items.map((item, index) => (
            <Pressable
              key={item.label}
              nativeID={`${id}-${index}`}
              role="menuitem"
              onPress={() => run(item)}
              className={`min-h-[50px] flex-row items-center gap-3 px-5 active:bg-press web:md:min-h-9 web:md:gap-2.5 web:md:rounded-md web:md:px-2.5 ${index === active ? "bg-sunken" : "hover:bg-sunken"}`}
            >
              <Icon name={item.icon} size={20} tone={item.isDanger ? "red" : "quiet"} />
              <Text kind="bare"
                tone={item.isDanger ? "red" : "text"}
                className="text-[16px] font-medium leading-[22px] web:md:text-body-pc"
              >
                {item.label}
              </Text>
            </Pressable>
          ))}
        </View>
      </DropPanel>
    </View>
  );
}

interface DotsProps {
  ref: Ref<View>;
  label: string;
  icon: IconName;
  isOpen: boolean;
  menuId: string;
  activeId: string | undefined;
  onPress: () => void;
  onKey: (event: WebKey) => void;
}

function Dots({ ref, label, icon, isOpen, menuId, activeId, onPress, onKey }: DotsProps) {
  return (
    <Pressable
      ref={ref}
      role="button"
      aria-label={label}
      aria-expanded={isOpen}
      onPress={onPress}
      className={`h-11 w-11 items-center justify-center rounded-full web:md:h-8 web:md:w-8 web:md:rounded-lg ${isOpen ? "bg-press" : "hover:bg-press active:bg-press"}`}
      {...webProps({
        "aria-haspopup": "menu",
        "aria-controls": isOpen ? menuId : undefined,
        "aria-activedescendant": isOpen ? activeId : undefined,
        onKeyDown: onKey,
      })}
    >
      <Icon name={icon} size={icon === "dots-horizontal" ? 20 : 22} />
    </Pressable>
  );
}
