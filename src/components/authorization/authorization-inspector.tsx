import { useState } from "react";
import { Button, Dialog, IconButton, Maximize2 } from "@/design-system";
import { parseAuthorizationHeader } from "@/util/authorization";
import { getSignatureHeaderInfo, parseSignatureHeader } from "@/util/hmac";
import {
  AuthorizationDetails,
  authorizationScheme,
} from "./authorization-details";
import { SignatureDetails } from "./signature-details";

interface AuthorizationInspectorProps {
  value: string;
  /** "signature" for HMAC signature headers, "authorization" otherwise. */
  kind: "authorization" | "signature";
  headerName: string;
  requestBody?: string;
}

/** An "Inspect" button beside a header value, opening a details dialog. */
export function AuthorizationInspector({
  value,
  kind,
  headerName,
  requestBody,
}: AuthorizationInspectorProps) {
  const [open, setOpen] = useState(false);
  const isSignature = kind === "signature";
  const headerInfo = isSignature ? getSignatureHeaderInfo(headerName) : null;
  const parsedAuth =
    open && !isSignature ? parseAuthorizationHeader(value) : null;

  return (
    <>
      <IconButton
        label={isSignature ? "Inspect signature" : "Inspect authorization"}
        icon={Maximize2}
        onClick={() => setOpen(true)}
      />
      <Dialog
        open={open}
        onOpenChange={setOpen}
        title={
          isSignature
            ? `${headerInfo?.service || "Unknown"} signature`
            : `${authorizationScheme(parsedAuth)} authorization`
        }
        description={
          isSignature
            ? headerInfo?.description || "Details about the signature header"
            : "Details about the Authorization header"
        }
        footer={<Button onClick={() => setOpen(false)}>Close</Button>}
      >
        {open &&
          (isSignature ? (
            <SignatureDetails
              parsed={parseSignatureHeader(value)}
              headerName={headerName}
              requestBody={requestBody}
            />
          ) : (
            parsedAuth && (
              <AuthorizationDetails
                parsed={parsedAuth}
                value={value}
                requestBody={requestBody}
              />
            )
          ))}
      </Dialog>
    </>
  );
}
