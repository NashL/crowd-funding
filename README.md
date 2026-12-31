# Crowdfunding with contributor approvals

An Ethereum crowdfunding prototype where contributors vote on how a campaign spends its balance. A Next.js and TypeScript interface connects to two Solidity contracts through Web3.js. The factory creates campaigns, and each campaign holds its balance and records approvers and payment requests.

**For testing only. Do not use real funds.**

## How a payment is approved

[Campaign.sol](ethereum/contracts/Campaign.sol) defines the lifecycle of each request.

1. The creator sets a minimum contribution in wei and becomes the campaign manager.
2. A contribution must **exceed** the minimum for the sender to become an approver.
3. Only the manager can propose a payment, specifying a description, amount and recipient. Contributors can then vote to approve the request.
4. Once a pending request meets the approval threshold, the manager can finalize it. The contract transfers the requested amount to the recipient and marks the request complete.

**Approval limits.** The way the contract counts participation can leave a payment request below the approval threshold even when all contributors support it. Funds may remain locked in the campaign. The contract has no campaign deadline, funding goal or automatic refund mechanism.

## From the interface to the contracts

- [Home](pages/index.tsx) loads campaign addresses with `getServerSideProps`. The [campaign pages](pages/campaigns) show balances, managers and requests. Forms support campaign creation, contributions and payment proposals.
- [Web3 setup](ethereum/web3.js) requests accounts from an injected browser wallet when available and otherwise uses an HTTP provider. The [contract wrapper](ethereum/factory.js) converts contributions and payment amounts from ether to wei and sends transactions from the first account.
- The [requests table](components/RequestsTable.tsx) shows approval counts and completion status. Its Approve and Finalize buttons call the corresponding contract methods. The contract enforces the permissions.

## Explore locally

[package.json](package.json) specifies Node.js 16.x. With dependencies installed, `npm test` runs the [Mocha suite](test/Campaign.test.js) on an in-memory Ganache provider. It uses the [checked-in contract artifacts](ethereum/build) and exercises campaign creation, contributions and a payment through finalization. Ganache supplies the test accounts.

The Next.js development script is `npm run dev`. Server-side reads need an RPC endpoint and a deployed factory on the same network. [env.local.example](env.local.example) lists `INFURA_ADDRESS` and `FACTORY_CONTRACT_ADDRESS`. [next.config.js](next.config.js) has no explicit mapping of these variables into the browser bundle. Client-side transactions, deployment and test results are unverified.

### Deployment configuration

[ethereum/deploy.js](ethereum/deploy.js) reads `WALLET_MNEMONIC` and `INFURA_ADDRESS` from the Node process environment and stops if either is missing or blank. The standalone script has no Next.js environment loader. Keep wallet credentials out of source control and the browser.

## Credits

The interface builds on the [Material UI](https://github.com/mui/material-ui) Next.js with TypeScript example and uses Emotion for styling. The [site footer](components/Layout/footer.js) credits Oscar Luza.

## Local commit checks

With Python 3 available, run `git config --local core.hooksPath .githooks` in a fresh clone to enable the [pre-commit check](.githooks/pre-commit). It checks staged files for common credential patterns and local configuration without printing matches. Review staged changes as well, since pattern checks can miss secrets.
