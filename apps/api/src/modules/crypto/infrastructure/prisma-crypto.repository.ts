import { Inject, Injectable } from '@nestjs/common';
import { CRYPTO_ASSETS, type CryptoAsset } from '@betaway/contracts';
import { DatabaseService } from '../../../infrastructure/database/database.service.js';
import { Prisma } from '../../../generated/prisma/client.js';
import { CryptoRepository } from '../application/crypto.repository.js';
import type { CryptoAddress, CryptoDeposit, DepositReport } from '../domain/crypto.js';

interface DepositRow {
  id: string;
  userId: string;
  cryptoAmount: Prisma.Decimal;
  status: CryptoDeposit['status'];
  credited: bigint | null;
  txHash: string | null;
  createdAt: Date;
  address: { asset: string };
}

@Injectable()
export class PrismaCryptoRepository extends CryptoRepository {
  constructor(@Inject(DatabaseService) private readonly database: DatabaseService) {
    super();
  }

  private get db() {
    return this.database.client;
  }

  async findAddress(provider: string, userId: string, asset: CryptoAsset) {
    const row = await this.db.cryptoAddress.findUnique({
      where: { provider_userId_asset: { provider, userId, asset } },
    });
    return row && toAddress(row);
  }

  async findAddressAt(provider: string, asset: CryptoAsset, address: string) {
    const row = await this.db.cryptoAddress.findUnique({
      where: { provider_asset_address: { provider, asset, address } },
    });
    return row && toAddress(row);
  }

  async saveAddress(address: Omit<CryptoAddress, 'id' | 'deactivatedAt'>): Promise<CryptoAddress> {
    const { provider, userId, asset } = address;
    await this.db.cryptoAddress.createMany({
      data: [address],
      skipDuplicates: true,
    });
    return (await this.findAddress(provider, userId, asset))!;
  }

  async deactivate(provider: string, asset: CryptoAsset, address: string, at: Date) {
    await this.db.cryptoAddress.updateMany({
      where: { provider, asset, address, deactivatedAt: null },
      data: { deactivatedAt: at },
    });
  }

  async deposits(userId: string, limit: number): Promise<CryptoDeposit[]> {
    const rows = await this.db.cryptoDeposit.findMany({
      where: { userId },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: limit,
      include: { address: { select: { asset: true } } },
    });
    return rows.map(toDeposit);
  }

  async apply(
    provider: string,
    address: CryptoAddress,
    report: DepositReport,
  ): Promise<CryptoDeposit | null> {
    const cryptoAmount = new Prisma.Decimal(report.cryptoAmount);
    // Created as pending and as old as can be, so that the update below applies this report.
    await this.db.cryptoDeposit.createMany({
      data: [
        {
          addressId: address.id,
          userId: address.userId,
          provider,
          providerRef: report.ref,
          cryptoAmount,
          reportedAt: new Date(0),
        },
      ],
      skipDuplicates: true,
    });
    const credits = report.status === 'CREDITED';
    if (credits && (report.credit === null || report.credit <= 0n)) {
      throw new Error(`Deposit ${report.ref} was reported credited without an amount`);
    }
    // Final deposits never change, and a report older than the last one applied is ignored.
    // A second delivery of the same report waits for the first, then finds nothing to change.
    const [row] = await this.db.cryptoDeposit.updateManyAndReturn({
      where: {
        provider,
        providerRef: report.ref,
        addressId: address.id,
        status: { in: ['PENDING', 'HELD'] },
        reportedAt: { lte: report.reportedAt },
      },
      data: {
        status: report.status,
        cryptoAmount,
        reportedAt: report.reportedAt,
        ...(report.txHash && { txHash: report.txHash }),
        ...(credits && { credited: report.credit, creditedAt: new Date() }),
      },
    });
    return credits && row ? toDeposit({ ...row, address: { asset: address.asset } }) : null;
  }
}

function asset(value: string): CryptoAsset {
  if (!(CRYPTO_ASSETS as readonly string[]).includes(value))
    throw new Error(`Unknown asset ${value}`);
  return value as CryptoAsset;
}

function toAddress(row: {
  id: string;
  userId: string;
  provider: string;
  asset: string;
  address: string;
  deactivatedAt: Date | null;
}): CryptoAddress {
  const { id, userId, provider, address, deactivatedAt } = row;
  return { id, userId, provider, asset: asset(row.asset), address, deactivatedAt };
}

function toDeposit(row: DepositRow): CryptoDeposit {
  const { id, userId, status, credited, txHash, createdAt } = row;
  return {
    id,
    userId,
    asset: asset(row.address.asset),
    // Without trailing zeros, as the provider wrote it.
    cryptoAmount: row.cryptoAmount
      .toFixed()
      .replace(/(\.\d*?)0+$/, '$1')
      .replace(/\.$/, ''),
    status,
    credited,
    txHash,
    createdAt,
  };
}
