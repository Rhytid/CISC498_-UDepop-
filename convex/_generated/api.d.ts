/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as auth from "../auth.js";
import type * as conversations from "../conversations.js";
import type * as dev from "../dev.js";
import type * as follows from "../follows.js";
import type * as http from "../http.js";
import type * as lib from "../lib.js";
import type * as listings from "../listings.js";
import type * as messages from "../messages.js";
import type * as notifications from "../notifications.js";
import type * as photos from "../photos.js";
import type * as reviews from "../reviews.js";
import type * as saved from "../saved.js";
import type * as storage from "../storage.js";
import type * as testHelpers from "../testHelpers.js";
import type * as users from "../users.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  auth: typeof auth;
  conversations: typeof conversations;
  dev: typeof dev;
  follows: typeof follows;
  http: typeof http;
  lib: typeof lib;
  listings: typeof listings;
  messages: typeof messages;
  notifications: typeof notifications;
  photos: typeof photos;
  reviews: typeof reviews;
  saved: typeof saved;
  storage: typeof storage;
  testHelpers: typeof testHelpers;
  users: typeof users;
}>;

/**
 * A utility for referencing Convex functions in your app's public API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;

/**
 * A utility for referencing Convex functions in your app's internal API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = internal.myModule.myFunction;
 * ```
 */
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;

export declare const components: {};
