// Copyright (c) 2026 HOOX · AXIS · hoox-sh (jango_blockchained)
//
// SPDX-License-Identifier: AGPL-3.0-only

/**
 * AXIS UI kit — single documented public entry point for reusable interface
 * primitives.
 *
 * This module is a barrel + the missing compact primitives (`Button`,
 * `IconButton`, `Checkbox`, `Panel`, `Badge`, `Kbd`). The canonical
 * implementations stay next to the features that own their styling, so
 * existing imports keep working:
 *
 * - compact chrome (`sc-*`): `Button`, `IconButton`, `Checkbox`, `ScInput`,
 *   `Panel`, `Badge`, `Kbd`, `ScField`, `Spinner`, `Modal`, `Popover`
 * - studio page scale (`ax-*`): `Field`/`Input`/`Select`/`Textarea`/`Toggle`/
 *   `Hint`/`Card`/`Section`/`Chip`/`Status`/`Tabs`/`EmptyState` and friends
 * - design explorations (`axd-*`): `AppButton` + `useMicrofeedback`
 *
 * See `./README.md` for the contract, style layers, and migration notes.
 *
 * @module ui/kit
 */

// ── Class merge + solid-ui copy-in primitives ──────────────────────────────
export { cn } from './cn';
export {
  Dialog as DialogRoot,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogOverlay,
  DialogTitle,
  DialogTrigger,
} from './solid/dialog';
export type {
  DialogCloseProps,
  DialogContentProps,
  DialogDescriptionProps,
  DialogFooterProps,
  DialogHeaderProps,
  DialogOverlayProps,
  DialogProps,
  DialogTitleProps,
  DialogTriggerProps,
} from './solid/dialog';
export {
  Popover as PopoverRoot,
  PopoverArrow,
  PopoverCloseButton,
  PopoverContent,
  PopoverDescription,
  PopoverHeader,
  PopoverTitle,
  PopoverTrigger,
} from './solid/popover';
export type {
  PopoverArrowProps,
  PopoverCloseButtonProps,
  PopoverContentProps,
  PopoverDescriptionProps,
  PopoverHeaderProps,
  PopoverProps as SolidPopoverProps,
  PopoverTitleProps,
  PopoverTriggerProps,
} from './solid/popover';
export {
  ContextMenu as ContextMenuRoot,
  ContextMenuCheckboxItem,
  ContextMenuContent,
  ContextMenuGroup,
  ContextMenuItem,
  ContextMenuLabel,
  ContextMenuRadioGroup,
  ContextMenuRadioItem,
  ContextMenuSeparator,
  ContextMenuShortcut,
  ContextMenuSub,
  ContextMenuSubContent,
  ContextMenuSubTrigger,
  ContextMenuTrigger,
} from './solid/context-menu';
export type {
  ContextMenuCheckboxItemProps,
  ContextMenuContentProps,
  ContextMenuGroupProps,
  ContextMenuItemProps,
  ContextMenuLabelProps,
  ContextMenuProps as SolidContextMenuProps,
  ContextMenuRadioGroupProps,
  ContextMenuRadioItemProps,
  ContextMenuSeparatorProps,
  ContextMenuShortcutProps,
  ContextMenuSubContentProps,
  ContextMenuSubProps,
  ContextMenuSubTriggerProps,
  ContextMenuTriggerProps,
} from './solid/context-menu';
export {
  Tabs as TabsRoot,
  TabsContent,
  TabsList,
  tabsListClass,
  tabsTriggerClass,
  TabsTrigger,
} from './solid/tabs';
export type { TabsContentProps, TabsListProps, TabsProps, TabsTriggerProps } from './solid/tabs';
export {
  Select as SelectRoot,
  SelectContent,
  SelectGroup,
  SelectGroupLabel,
  SelectItem,
  SelectLabel,
  SelectSeparator,
  selectContentClass,
  selectItemClass,
  selectTriggerClass,
  SelectTrigger,
  SelectValue,
} from './solid/select';
export type {
  SelectContentProps,
  SelectGroupLabelProps,
  SelectGroupProps,
  SelectItemProps,
  SelectLabelProps,
  SelectProps as SolidSelectProps,
  SelectSeparatorProps,
  SelectTriggerProps,
  SelectValueProps,
} from './solid/select';
export { Select } from './Select';
export type { SelectOption, SelectProps } from './Select';
export {
  Tooltip as TooltipRoot,
  TooltipArrow,
  TooltipContent,
  TooltipShortcut,
  TooltipTrigger,
} from './solid/tooltip';
export type {
  TooltipArrowProps,
  TooltipContentProps,
  TooltipProps as SolidTooltipProps,
  TooltipShortcutProps,
  TooltipTriggerProps,
} from './solid/tooltip';
export { Tooltip } from './Tooltip';
export type { TooltipProps } from './Tooltip';

// ── Compact kit primitives (new canonical names) ───────────────────────────
export { Button, IconButton } from './Button';
export type { ButtonProps, IconButtonProps, ButtonSize, ButtonVariant } from './Button';
export { buttonClass } from './button-classes';
export type { ButtonClassOptions } from './button-classes';
export { Checkbox } from './Checkbox';
export type { CheckboxLayout, CheckboxProps } from './Checkbox';
export { ScInput } from './Input';
export type { ScInputProps, ScInputSize } from './Input';
export { Panel } from './Panel';
export type { PanelProps } from './Panel';
export { Badge } from './Badge';
export type { BadgeProps, BadgeTone } from './Badge';
export { Kbd } from './Kbd';
export type { KbdProps } from './Kbd';

// ── Shared overlay shells + compact controls ───────────────────────────────
export { Modal, Modal as Dialog } from '../Modal';
export type { ModalProps } from '../Modal';
export { Popover } from '../Popover';
export type { PopoverProps } from '../Popover';
export { ScField } from '../Field';
export { Spinner, Spinner as Loader } from '../Spinner';
export type { SpinnerProps } from '../Spinner';
export { HooxLoader } from '../HooxLoader';
export type { HooxLoaderProps } from '../HooxLoader';
export { TopbarField } from '../TopbarField';
export type { TopbarFieldProps, TopbarFieldVariant } from '../TopbarField';

// ── Studio primitives (canonical implementations live in ../studio) ────────
export type { StudioPageId, SettingsTabId, AppPageProps } from '../studio';
export { isStudioPageId, isSettingsTabId } from '../studio';
export { STUDIO_PAGES, STUDIO_PAGE_BY_ID, studioPageMeta } from '../studio';
export type { StudioPageMeta } from '../studio';
export { AppPage } from '../studio';
export { AppPageHeader } from '../studio';
export { StudioButton } from '../studio';
export type { StudioButtonVariant } from '../studio';
export { AppButton } from '../studio';
export type {
  ButtonDesign,
  ButtonTone,
  ButtonSize as AppButtonSize,
  ButtonShape,
  FeedbackState,
} from '../studio';
export { useMicrofeedback } from '../studio';
export {
  StudioField,
  StudioFieldContext,
  StudioInput,
  StudioSelect,
  StudioToggle,
  StudioHint,
} from '../studio';
export type { StudioFieldContextValue } from '../studio';
export { StudioColorInput } from '../studio';
export { StudioRange } from '../studio';
export { StudioTextarea } from '../studio';
export { StudioSection } from '../studio';
export {
  StudioCard,
  StudioStat,
  StudioChip,
  StudioStatus,
  StudioEmpty,
  StudioCode,
  StudioList,
  StudioRow,
  studioHealthLabel,
} from '../studio';
export type { StudioHealth } from '../studio';
export { StudioTabs } from '../studio';
export { StudioFooter } from '../studio';
export { StudioJson } from '../studio';

// ── Stable aliases for the studio scale ────────────────────────────────────
export {
  StudioField as Field,
  StudioInput as Input,
  StudioTextarea as Textarea,
  StudioToggle as Toggle,
  StudioHint as Hint,
  StudioColorInput as ColorInput,
  StudioRange as Range,
} from '../studio';
export {
  StudioCard as Card,
  StudioSection as Section,
  StudioStat as Stat,
  StudioCode as Code,
  StudioList as List,
  StudioRow as Row,
  StudioEmpty as EmptyState,
  StudioChip as Chip,
  StudioStatus as Status,
  StudioTabs as Tabs,
} from '../studio';
