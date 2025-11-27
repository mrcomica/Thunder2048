import { bytesToHex, getAddress } from "viem";
import type { Address } from "viem";
import { THUNDER_2048_ADDRESS } from "@/constants/contracts";

declare global {
    interface Window {
        RelayerSDK?: any;
        relayerSDK?: any;
        ethereum?: any;
        okxwallet?: any;
    }
}

let fheInstance: any = null;

const getSDK = () => {
    if (typeof window === "undefined") {
        throw new Error("FHE SDK requires a browser environment");
    }
    const sdk = window.RelayerSDK || window.relayerSDK;
    if (!sdk) {
        throw new Error("Relayer SDK not loaded. Ensure the CDN script tag is present.");
    }
    return sdk;
};

export const initializeFHE = async (provider?: any) => {
    if (fheInstance) return fheInstance;
    if (typeof window === "undefined") {
        throw new Error("FHE SDK requires a browser environment");
    }

    const ethereumProvider =
        provider || window.ethereum || window.okxwallet?.provider || window.okxwallet;
    if (!ethereumProvider) {
        throw new Error("No wallet provider detected. Connect a wallet first.");
    }

    const sdk = getSDK();
    const { initSDK, createInstance, SepoliaConfig } = sdk;
    await initSDK();
    const config = { ...SepoliaConfig, network: ethereumProvider };
    fheInstance = await createInstance(config);
    return fheInstance;
};

const getInstance = async (provider?: any) => {
    if (fheInstance) return fheInstance;
    return initializeFHE(provider);
};

/**
 * Encrypt move direction (euint8) for making a game move
 * @param direction - 0=Up, 1=Down, 2=Left, 3=Right
 * @param userAddress - User's wallet address
 * @param provider - Optional wallet provider
 */
export const encryptMoveDirection = async (
    direction: 0 | 1 | 2 | 3,
    userAddress: Address,
    provider?: any
) => {
    if (direction < 0 || direction > 3) {
        throw new Error("Direction must be 0 (Up), 1 (Down), 2 (Left), or 3 (Right)");
    }

    console.log('[FHE] Encrypting move direction:', { direction, userAddress });
    const instance = await getInstance(provider);
    const contractAddr = getAddress(THUNDER_2048_ADDRESS);
    const userAddr = getAddress(userAddress);

    console.log('[FHE] Creating encrypted input for:', {
        contract: contractAddr,
        user: userAddr,
    });

    const input = instance.createEncryptedInput(contractAddr, userAddr);
    input.add8(direction);  // euint8 for direction

    console.log('[FHE] Encrypting input...');
    const { handles, inputProof } = await input.encrypt();
    console.log('[FHE] Encryption complete, handles:', handles.length);

    if (handles.length < 1) {
        throw new Error('FHE SDK returned insufficient handles');
    }

    return {
        directionHandle: bytesToHex(handles[0]) as `0x${string}`,
        proof: bytesToHex(inputProof) as `0x${string}`,
    };
};

/**
 * Encrypt game score (euint64) for submitting final score
 * @param score - The final game score
 * @param userAddress - User's wallet address
 * @param provider - Optional wallet provider
 */
export const encryptScore = async (
    score: bigint,
    userAddress: Address,
    provider?: any
) => {
    console.log('[FHE] Encrypting game score:', { score: score.toString(), userAddress });
    const instance = await getInstance(provider);
    const contractAddr = getAddress(THUNDER_2048_ADDRESS);
    const userAddr = getAddress(userAddress);

    console.log('[FHE] Creating encrypted input for:', {
        contract: contractAddr,
        user: userAddr,
    });

    const input = instance.createEncryptedInput(contractAddr, userAddr);
    input.add64(score);  // euint64 for score

    console.log('[FHE] Encrypting input...');
    const { handles, inputProof } = await input.encrypt();
    console.log('[FHE] Encryption complete, handles:', handles.length);

    if (handles.length < 1) {
        throw new Error('FHE SDK returned insufficient handles');
    }

    return {
        scoreHandle: bytesToHex(handles[0]) as `0x${string}`,
        proof: bytesToHex(inputProof) as `0x${string}`,
    };
};

/**
 * Get FHE instance (for advanced usage)
 */
export const getFHEInstance = async (provider?: any) => {
    return getInstance(provider);
};
