/**
 * Global type declarations for the Spicetify runtime API.
 * Spicetify is injected as a global by the Spotify desktop client.
 * This file provides just enough types for the IDE to stop complaining.
 */

declare namespace Spicetify {
  const React: typeof import("react");
  const ReactDOM: typeof import("react-dom");

  // ─── Player ──────────────────────────────────────────────────────
  namespace Player {
    function addEventListener(event: string, callback: () => void): void;
    function removeEventListener(event: string, callback: () => void): void;
    const data: {
      item?: {
        uri: string;
        metadata?: {
          title?: string;
          artist_name?: string;
          album_title?: string;
          image_url?: string;
          [key: string]: string | undefined;
        };
      };
    } | null;
  }

  // ─── LocalStorage ────────────────────────────────────────────────
  namespace LocalStorage {
    function get(key: string): string | null;
    function set(key: string, value: string): void;
    function remove(key: string): void;
    function clear(): void;
  }

  // ─── Panel ───────────────────────────────────────────────────────
  namespace Panel {
    const reservedPanelIds: Record<string | number, string | number>;
    const currentPanel: number;

    interface PanelRegistration {
      id: number;
      toggle: () => Promise<void>;
      onStateChange: (callback: (isActive: boolean) => void) => void;
      isActive: boolean;
    }

    interface PanelProps {
      label?: string;
      children: React.ReactNode;
      isCustom?: boolean;
    }

    function registerPanel(props: PanelProps): PanelRegistration;
    function hasPanel(id: number): boolean;
    function getPanel(id: number): React.ReactNode | undefined;
    function setPanel(id: number): Promise<void>;
    function subPanelState(callback: (id: number) => void): void;

    const Components: {
      PanelSkeleton: any;
      PanelContent: any;
      PanelHeader: any;
    };
  }

  // ─── ReactComponent ──────────────────────────────────────────────
  namespace ReactComponent {
    const PanelSkeleton: React.ComponentType<any>;
    const PanelContent: React.ComponentType<any>;
    const PanelHeader: React.ComponentType<any>;
    const TooltipWrapper: React.ComponentType<any>;
    const IconComponent: React.ComponentType<any>;
    const TextComponent: React.ComponentType<any>;
    const MenuItem: React.ComponentType<any>;
    const Menu: React.ComponentType<any>;
    const ContextMenu: React.ComponentType<any>;
  }

  // ─── Topbar ──────────────────────────────────────────────────────
  namespace Topbar {
    class Button {
      constructor(
        label: string,
        icon: string,
        onClick: () => void,
        disabled?: boolean
      );
      label: string;
      icon: string;
      element: HTMLButtonElement;
    }
  }

  // ─── PopupModal ──────────────────────────────────────────────────
  namespace PopupModal {
    function display(props: {
      title: string;
      content: HTMLElement | string;
      isLarge?: boolean;
    }): void;
    function hide(): void;
  }

  // ─── SVGIcons ────────────────────────────────────────────────────
  const SVGIcons: Record<string, string>;

  // ─── Functions ───────────────────────────────────────────────────
  function showNotification(
    message: string,
    isError?: boolean,
    msTimeout?: number
  ): void;
}
