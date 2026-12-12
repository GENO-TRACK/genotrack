import {
  BadGatewayException,
  Injectable,
  InternalServerErrorException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

type OtpPurpose = 'registration' | 'login';

@Injectable()
export class EmailService {
  private readonly apiKey: string;
  private readonly senderEmail: string;
  private readonly senderName: string;

  constructor(private readonly configService: ConfigService) {
    this.apiKey = this.configService.getOrThrow<string>('BREVO_API_KEY');
    this.senderEmail = this.configService.getOrThrow<string>(
      'BREVO_SENDER_EMAIL',
    );
    this.senderName =
      this.configService.get<string>('BREVO_SENDER_NAME') ?? 'GenoTrack';
  }

  async sendOtpEmail(
    recipientEmail: string,
    otp: string,
    purpose: OtpPurpose,
  ): Promise<void> {
    const subject =
      purpose === 'registration'
        ? 'GenoTrack - Email Verification'
        : 'GenoTrack - Login Verification';

    const message =
      purpose === 'registration'
        ? 'Use this code to verify your GenoTrack account.'
        : 'Use this code to complete your GenoTrack login.';

    const htmlContent = `
      <!DOCTYPE html>
      <html>
        <body style="font-family: Arial, sans-serif; color: #333;">
          <h2>GenoTrack</h2>
          <p>${message}</p>
          <h1 style="letter-spacing: 8px;">${otp}</h1>
          <p>This code expires in 5 minutes.</p>
          <p>If you did not request this code, please ignore this email.</p>
        </body>
      </html>
    `;

    try {
      const response = await fetch(
        'https://api.brevo.com/v3/smtp/email',
        {
          method: 'POST',
          headers: {
            accept: 'application/json',
            'api-key': this.apiKey,
            'content-type': 'application/json',
          },
          body: JSON.stringify({
            sender: {
              name: this.senderName,
              email: this.senderEmail,
            },
            to: [{ email: recipientEmail }],
            subject,
            htmlContent,
            textContent: `${message}\n\nYour verification code is: ${otp}\n\nThis code expires in 5 minutes.`,
          }),
        },
      );

      if (!response.ok) {
        throw new BadGatewayException(
          'Email provider rejected the sending request.',
        );
      }
    } catch (error) {
      if (error instanceof BadGatewayException) {
        throw error;
      }

      throw new InternalServerErrorException(
        'Failed to communicate with the email provider.',
      );
    }
  }
}