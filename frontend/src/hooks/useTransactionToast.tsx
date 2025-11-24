import { useEffect } from "react";
import { useWaitForTransactionReceipt } from "wagmi";
import { toast } from "@/hooks/use-toast";
import { ExternalLink, CheckCircle2, XCircle, Loader2 } from "lucide-react";

const SEPOLIA_EXPLORER_URL = "https://sepolia.etherscan.io";

export const getExplorerTxUrl = (hash: string) => {
  return `${SEPOLIA_EXPLORER_URL}/tx/${hash}`;
};

export const getExplorerAddressUrl = (address: string) => {
  return `${SEPOLIA_EXPLORER_URL}/address/${address}`;
};

const truncateHash = (hash: string) => {
  return `${hash.slice(0, 6)}...${hash.slice(-4)}`;
};

interface TransactionToastOptions {
  hash?: `0x${string}`;
  pendingTitle?: string;
  pendingDescription?: string;
  successTitle?: string;
  successDescription?: string;
  errorTitle?: string;
  errorDescription?: string;
}

export const useTransactionToast = (options: TransactionToastOptions) => {
  const {
    hash,
    pendingTitle = "Transaction Pending",
    pendingDescription = "Waiting for confirmation...",
    successTitle = "Transaction Confirmed",
    successDescription = "Your transaction has been confirmed.",
    errorTitle = "Transaction Failed",
    errorDescription = "Your transaction has failed.",
  } = options;

  const { isLoading, isSuccess, isError, error } = useWaitForTransactionReceipt({
    hash,
  });

  useEffect(() => {
    if (!hash) return;

    if (isLoading) {
      toast({
        title: pendingTitle,
        description: (
          <div className="flex flex-col gap-2">
            <div className="flex items-center gap-2">
              <Loader2 className="h-4 w-4 animate-spin text-yellow-500" />
              <span>{pendingDescription}</span>
            </div>
            <a
              href={getExplorerTxUrl(hash)}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1 text-xs text-blue-400 hover:text-blue-300 hover:underline"
            >
              <span>View on Etherscan: {truncateHash(hash)}</span>
              <ExternalLink className="h-3 w-3" />
            </a>
          </div>
        ),
        variant: "warning",
      });
    }
  }, [hash, isLoading, pendingTitle, pendingDescription]);

  useEffect(() => {
    if (!hash) return;

    if (isSuccess) {
      toast({
        title: successTitle,
        description: (
          <div className="flex flex-col gap-2">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-green-500" />
              <span>{successDescription}</span>
            </div>
            <a
              href={getExplorerTxUrl(hash)}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1 text-xs text-blue-400 hover:text-blue-300 hover:underline"
            >
              <span>View on Etherscan: {truncateHash(hash)}</span>
              <ExternalLink className="h-3 w-3" />
            </a>
          </div>
        ),
        variant: "success",
      });
    }
  }, [hash, isSuccess, successTitle, successDescription]);

  useEffect(() => {
    if (!hash) return;

    if (isError) {
      const errorMessage = error?.message || errorDescription;
      toast({
        title: errorTitle,
        description: (
          <div className="flex flex-col gap-2">
            <div className="flex items-center gap-2">
              <XCircle className="h-4 w-4 text-red-500" />
              <span className="text-xs">{errorMessage.slice(0, 100)}</span>
            </div>
            <a
              href={getExplorerTxUrl(hash)}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1 text-xs text-blue-400 hover:text-blue-300 hover:underline"
            >
              <span>View on Etherscan: {truncateHash(hash)}</span>
              <ExternalLink className="h-3 w-3" />
            </a>
          </div>
        ),
        variant: "destructive",
      });
    }
  }, [hash, isError, error, errorTitle, errorDescription]);

  return {
    isLoading,
    isSuccess,
    isError,
    error,
  };
};

// Helper function to show transaction submitted toast
export const showTransactionSubmittedToast = (
  hash: `0x${string}`,
  title = "Transaction Submitted"
) => {
  toast({
    title,
    description: (
      <div className="flex flex-col gap-2">
        <div className="flex items-center gap-2">
          <Loader2 className="h-4 w-4 animate-spin text-blue-500" />
          <span>Transaction submitted to the network</span>
        </div>
        <a
          href={getExplorerTxUrl(hash)}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center gap-1 text-xs text-blue-400 hover:text-blue-300 hover:underline"
        >
          <span>View on Etherscan: {truncateHash(hash)}</span>
          <ExternalLink className="h-3 w-3" />
        </a>
      </div>
    ),
    variant: "default",
  });
};

// Helper function to show error toast
export const showErrorToast = (
  title: string,
  message: string
) => {
  toast({
    title,
    description: (
      <div className="flex items-center gap-2">
        <XCircle className="h-4 w-4 text-red-500" />
        <span className="text-xs">{message.slice(0, 150)}</span>
      </div>
    ),
    variant: "destructive",
  });
};

// Helper function to show success toast
export const showSuccessToast = (
  title: string,
  message: string,
  hash?: `0x${string}`
) => {
  toast({
    title,
    description: (
      <div className="flex flex-col gap-2">
        <div className="flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 text-green-500" />
          <span>{message}</span>
        </div>
        {hash && (
          <a
            href={getExplorerTxUrl(hash)}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-1 text-xs text-blue-400 hover:text-blue-300 hover:underline"
          >
            <span>View on Etherscan: {truncateHash(hash)}</span>
            <ExternalLink className="h-3 w-3" />
          </a>
        )}
      </div>
    ),
    variant: "success",
  });
};
