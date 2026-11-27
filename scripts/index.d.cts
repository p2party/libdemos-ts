import type * as Binding from "./index.js";

declare const ondemos: typeof Binding.default;
declare namespace ondemos {
  type Proof = Binding.Proof;
  type SignKeyPair = Binding.SignKeyPair;
}
export = ondemos;
