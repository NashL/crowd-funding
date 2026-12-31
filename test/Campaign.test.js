const assert = require("assert");
const ganache = require("ganache-cli");
const options = { gasLimit: 1000000000 };
const Web3 = require("web3");

const web3 = new Web3(ganache.provider(options));

const compiledFactory = require("../ethereum/build/CampaignFactory.json");
const compiledCampaign = require("../ethereum/build/Campaign.json");

let accounts;
let factory;
let campaignAddress;
let campaign;

beforeEach(async () => {
  accounts = await web3.eth.getAccounts();

  factory = await new web3.eth.Contract(compiledFactory.abi)
    .deploy({
      data: compiledFactory.evm.bytecode.object,
    })
    .send({ from: accounts[0], gas: 1000000000 });

  await factory.methods.createCampaign("100").send({
    from: accounts[0],
    gas: 100000000,
  });
  [campaignAddress] = await factory.methods.getDeployedCampaigns().call();

  // This is the way of getting a Contract already deployed
  campaign = await new web3.eth.Contract(compiledCampaign.abi, campaignAddress);
});

describe("Campaigns", () => {
  it("deploys a factory and a campaign", () => {
    assert.ok(factory.options.address);
    assert.ok(campaign.options.address);
  });

  it("marks callers as the campaign manager", async () => {
    const manager = await campaign.methods.manager().call();
    assert.strictEqual(accounts[0], manager);
  });

  it("allows people to contribute money and marks them as approvers", async () => {
    await campaign.methods.contribute().send({
      value: "200",
      from: accounts[1],
    });
    const isContributor = await campaign.methods.approvers(accounts[1]).call();
    assert(isContributor);
  });

  it("requires a contribution above the minimum", async () => {
    for (const value of ["5", "100"]) {
      await assert.rejects(
        campaign.methods.contribute().send({ value, from: accounts[1] }),
        /revert/i
      );
    }
    assert.strictEqual(await campaign.methods.approversCount().call(), "0");
  });

  it("counts each address once even after repeated contributions", async () => {
    const manager = { from: accounts[0], gas: "1000000" };
    const first = { from: accounts[1], gas: "1000000" };
    const second = { from: accounts[2], gas: "1000000" };
    for (const voter of [first, first, second]) {
      await campaign.methods.contribute().send({ ...voter, value: "200" });
    }
    assert.strictEqual(await campaign.methods.approversCount().call(), "2");
    await assert.rejects(campaign.methods.approveRequest(0).send(first), /revert/i);
    await campaign.methods.createRequest("Parts", "150", accounts[3]).send(manager);
    await campaign.methods.approveRequest(0).send(first);
    await assert.rejects(campaign.methods.approveRequest(0).send(first), /revert/i);
    await assert.rejects(campaign.methods.finalizeRequest(0).send(manager), /revert/i);
    await campaign.methods.approveRequest(0).send(second);
    await assert.rejects(campaign.methods.finalizeRequest(0).send(first), /revert/i);
    await campaign.methods.finalizeRequest(0).send(manager);
    assert.strictEqual((await campaign.methods.requests(0).call()).complete, true);
    await assert.rejects(campaign.methods.finalizeRequest(0).send(manager), /revert/i);
  });

  it("allows one contributor to approve after contributing twice", async () => {
    const manager = { from: accounts[0], gas: "1000000" };
    const voter = { from: accounts[1], gas: "1000000" };
    for (let i = 0; i < 2; i++) {
      await campaign.methods.contribute().send({ ...voter, value: "200" });
    }
    await campaign.methods.createRequest("Parts", "100", accounts[2]).send(manager);
    await campaign.methods.approveRequest(0).send(voter);
    await campaign.methods.finalizeRequest(0).send(manager);
    assert.strictEqual(await web3.eth.getBalance(campaignAddress), "300");
  });

  it("allows manager to make a payment request", async () => {
    await campaign.methods
      .createRequest("Buy batteries", "100", accounts[1])
      .send({
        from: accounts[0],
        gas: "1000000",
      });
    const lastRequest = await campaign.methods.requests(0).call();
    assert.strictEqual("Buy batteries", lastRequest.description);
  });

  it("processes requests", async () => {
    await campaign.methods.contribute().send({
      from: accounts[0],
      value: web3.utils.toWei("10", "ether"),
    });

    await campaign.methods
      .createRequest("A", web3.utils.toWei("5", "ether"), accounts[1])
      .send({ from: accounts[0], gas: "1000000" });

    await campaign.methods.approveRequest(0).send({
      from: accounts[0],
      gas: "1000000",
    });

    await campaign.methods
      .finalizeRequest(0)
      .send({ from: accounts[0], gas: "1000000" });

    let balance = await web3.eth.getBalance(accounts[1]);
    balance = web3.utils.fromWei(balance, "ether");
    balance = parseFloat(balance);

    assert(balance > 104);
  });
});
