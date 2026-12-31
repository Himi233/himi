/// <reference types="astro/client" />

declare namespace App {
  interface Locals {
    requestId: string;
    locale: import("./crosscutting/i18n/index").Locale;
    services: import("./host/services").Services;
  }
}
