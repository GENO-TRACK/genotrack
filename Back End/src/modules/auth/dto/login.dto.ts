import {
  IsNotEmpty,
  IsString,
  Matches,
  MinLength,
} from 'class-validator';

export class LoginDto {
  @IsString()
  @IsNotEmpty()
  @Matches(/^\d+$/, {
    message: 'National ID must contain only digits',
  })
  nationalId: string;

  @IsString()
  @IsNotEmpty()
  @MinLength(4)
  password: string;
}