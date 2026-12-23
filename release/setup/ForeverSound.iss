; Instalador do ForeverSound (Inno Setup 6.6 ou mais novo) - by revmpt
; montado por release/build.js

#ifndef AppVer
  #define AppVer "0.0.0"
#endif
#define AppId "{{9C1E5A74-2B6F-4D38-8E0A-7F3C5D91B246}"

[Setup]
AppId={#AppId}
AppName=ForeverSound
AppVersion={#AppVer}
AppVerName=ForeverSound {#AppVer}
AppPublisher=revmpt
AppPublisherURL=https://github.com/DaviGerhardt/ForeverSound
AppSupportURL=https://github.com/DaviGerhardt/ForeverSound
AppUpdatesURL=https://github.com/DaviGerhardt/ForeverSound/releases
AppCopyright=by revmpt
VersionInfoVersion={#AppVer}
VersionInfoProductName=ForeverSound
VersionInfoDescription=Instalador do ForeverSound
VersionInfoCompany=revmpt
; o Premiere so procura plugins nesta pasta, por isso ela nao muda
DefaultDirName={userappdata}\Adobe\CEP\extensions\ForeverSound
UsePreviousAppDir=no
DisableDirPage=yes
DirExistsWarning=no
UninstallFilesDir={localappdata}\Programs\ForeverSound
PrivilegesRequired=lowest
DisableProgramGroupPage=yes
DisableWelcomePage=no
DisableReadyPage=no
ShowLanguageDialog=no
CloseApplications=no
OutputDir={#OutDir}
OutputBaseFilename=ForeverSound-Setup-v{#AppVer}
SetupIconFile=icon.ico
UninstallDisplayIcon={localappdata}\Programs\ForeverSound\icon.ico
UninstallDisplayName=ForeverSound
WizardStyle=modern dark
WizardSizePercent=100
WizardImageFile=wizard-164.bmp,wizard-205.bmp,wizard-246.bmp,wizard-287.bmp,wizard-328.bmp,wizard-410.bmp
WizardSmallImageFile=small-55.bmp,small-69.bmp,small-82.bmp,small-96.bmp,small-110.bmp,small-138.bmp
WizardImageStretch=yes
Compression=lzma2/max
LZMADictionarySize=16384
LZMANumBlockThreads=1
SolidCompression=yes

[Languages]
Name: "pt"; MessagesFile: "compiler:Languages\BrazilianPortuguese.isl"

[Messages]
pt.SetupWindowTitle=Instalar o ForeverSound
pt.WelcomeLabel1=Bem-vindo ao ForeverSound
pt.WelcomeLabel2=O MyInstants dentro do Premiere Pro.%n%nVamos colocar o ForeverSound {#AppVer} no seu Premiere.
pt.WizardReady=Pronto para instalar
pt.ReadyLabel1=Confira e clique em Instalar.
pt.ReadyLabel2a=Confira e clique em Instalar.
pt.ReadyLabel2b=Confira e clique em Instalar.
pt.ButtonNext=&Avançar >
pt.FinishedHeadingLabel=Tudo pronto!
pt.FinishedLabel=O ForeverSound {#AppVer} foi instalado.%n%nNo Premiere, abra Janela › Extensões › ForeverSound.%n%nSe ele não aparecer na lista, feche e abra o Premiere.
pt.FinishedLabelNoIcons=O ForeverSound {#AppVer} foi instalado.%n%nNo Premiere, abra Janela › Extensões › ForeverSound.%n%nSe ele não aparecer na lista, feche e abra o Premiere.
pt.ConfirmUninstall=Remover o ForeverSound deste computador?%n%nSeus sons, favoritos e histórico NÃO são tocados.
pt.UninstalledAll=O ForeverSound foi removido. Seus sons continuam no PC.

[InstallDelete]
; so o codigo do painel; os dados da pessoa ficam em outras pastas
Type: filesandordirs; Name: "{app}\js"
Type: filesandordirs; Name: "{app}\css"
Type: filesandordirs; Name: "{app}\jsx"

[Files]
; quadros do logo animado (so para a tela do instalador; ficam no topo para abrir rapido)
Source: "anim\*.bmp"; Flags: dontcopy
Source: "icon.ico"; DestDir: "{localappdata}\Programs\ForeverSound"; Flags: ignoreversion
; o manifest vai por ultimo: e por ele que o painel sabe que a versao nova chegou inteira
Source: "{#SrcDir}\*"; DestDir: "{app}"; Excludes: "\CSXS\*"; Flags: ignoreversion recursesubdirs createallsubdirs
Source: "{#SrcDir}\.debug"; DestDir: "{app}"; Flags: ignoreversion
Source: "{#SrcDir}\CSXS\*"; DestDir: "{app}\CSXS"; Flags: ignoreversion

[Registry]
; libera extensoes nao assinadas no Premiere (sem Creative Cloud, sem loja)
Root: HKCU; Subkey: "Software\Adobe\CSXS.9"; ValueType: string; ValueName: "PlayerDebugMode"; ValueData: "1"
Root: HKCU; Subkey: "Software\Adobe\CSXS.10"; ValueType: string; ValueName: "PlayerDebugMode"; ValueData: "1"
Root: HKCU; Subkey: "Software\Adobe\CSXS.11"; ValueType: string; ValueName: "PlayerDebugMode"; ValueData: "1"
Root: HKCU; Subkey: "Software\Adobe\CSXS.12"; ValueType: string; ValueName: "PlayerDebugMode"; ValueData: "1"
Root: HKCU; Subkey: "Software\Adobe\CSXS.13"; ValueType: string; ValueName: "PlayerDebugMode"; ValueData: "1"
Root: HKCU; Subkey: "Software\Adobe\CSXS.14"; ValueType: string; ValueName: "PlayerDebugMode"; ValueData: "1"
Root: HKCU; Subkey: "Software\Adobe\CSXS.15"; ValueType: string; ValueName: "PlayerDebugMode"; ValueData: "1"
Root: HKCU; Subkey: "Software\Adobe\CSXS.16"; ValueType: string; ValueName: "PlayerDebugMode"; ValueData: "1"

[UninstallDelete]
Type: dirifempty; Name: "{app}"
Type: dirifempty; Name: "{localappdata}\Programs\ForeverSound"

[Code]
const
  QUADROS = 24;
type
  TQuadros = array of TBitmap;
var
  ModoPage: TInputOptionWizardPage;
  DesinstStr, VersaoAnt: String;
  Desinstalou: Boolean;
  // animação: o botao do logo aperta e solta
  GrandeQ, PequenoQ: TQuadros;
  Grande, Pequeno: TBitmapImage;
  GW, GH, GX0, GY0, GX1, GY1: Integer;
  Quadro, Passo, Conta: Integer;
  Relogio: LongWord;

function SetTimer(hWnd, nIDEvent, uElapse, lpTimerFunc: LongWord): LongWord; external 'SetTimer@user32.dll stdcall';
function KillTimer(hWnd, uIDEvent: LongWord): BOOL; external 'KillTimer@user32.dll stdcall';

function Dois(N: Integer): String;
begin
  Result := IntToStr(N);
  if N < 10 then Result := '0' + Result;
end;

// carrega os quadros de um tamanho; qualquer falha = sem animação (o instalador segue igual)
function Carregar(Pre: String; var L: TQuadros): Boolean;
var I: Integer; F: String;
begin
  Result := False;
  try
    SetArrayLength(L, QUADROS);
    for I := 0 to QUADROS - 1 do
    begin
      F := Pre + '-' + Dois(I) + '.bmp';
      ExtractTemporaryFile(F);
      L[I] := TBitmap.Create;
      L[I].LoadFromFile(ExpandConstant('{tmp}\') + F);
    end;
    Result := True;
  except
    SetArrayLength(L, 0);
  end;
end;

procedure PorGrande(Base: TBitmapImage);
begin
  if Grande = nil then Exit;
  Grande.Parent := Base.Parent;
  Grande.SetBounds(Base.Left + (GX0 * Base.Width) div GW, Base.Top + (GY0 * Base.Height) div GH,
    ((GX1 - GX0) * Base.Width) div GW, ((GY1 - GY0) * Base.Height) div GH);
  Grande.BringToFront;
end;

procedure Girar(H, Msg, Id, Tempo: LongWord);
begin
  try
    Conta := Conta + 1;
    if Conta < Passo then Exit;
    Conta := 0;
    Quadro := (Quadro + 1) mod QUADROS;
    if (Grande <> nil) and Grande.Parent.Visible then Grande.Bitmap.Assign(GrandeQ[Quadro]);
    if (Pequeno <> nil) and Pequeno.Parent.Visible then Pequeno.Bitmap.Assign(PequenoQ[Quadro]);
  except
    KillTimer(0, Relogio);
    Relogio := 0;
  end;
end;

procedure IniciarAnimacao();
var B: TBitmapImage; W, S: Integer;
begin
  try
    B := WizardForm.WizardBitmapImage;
    W := B.Width;
    if W <= 170 then begin GW := 164; GH := 314; GX0 := 0; GY0 := 63; GX1 := 164; GY1 := 176; end
    else if W <= 250 then begin GW := 246; GH := 471; GX0 := 0; GY0 := 94; GX1 := 246; GY1 := 264; end
    else begin GW := 328; GH := 628; GX0 := 0; GY0 := 126; GX1 := 328; GY1 := 352; end;
    if Carregar('w' + IntToStr(GW), GrandeQ) then
    begin
      Grande := TBitmapImage.Create(WizardForm);
      Grande.Stretch := True;
      Grande.Bitmap.Assign(GrandeQ[0]);
      PorGrande(B);
    end;
    W := WizardForm.WizardSmallBitmapImage.Width;
    if W <= 60 then S := 55 else if W <= 90 then S := 82 else S := 110;
    if Carregar('s' + IntToStr(S), PequenoQ) then
    begin
      Pequeno := TBitmapImage.Create(WizardForm);
      Pequeno.Parent := WizardForm.WizardSmallBitmapImage.Parent;
      Pequeno.Stretch := True;
      Pequeno.SetBounds(WizardForm.WizardSmallBitmapImage.Left, WizardForm.WizardSmallBitmapImage.Top,
        WizardForm.WizardSmallBitmapImage.Width, WizardForm.WizardSmallBitmapImage.Height);
      Pequeno.Bitmap.Assign(PequenoQ[0]);
      Pequeno.BringToFront;
    end;
    if (Grande = nil) and (Pequeno = nil) then Exit;
    // um aperto a cada 2,4 segundos; instalando, 2 vezes mais rápido
    Passo := 2;
    Relogio := SetTimer(0, 0, 50, CreateCallback(@Girar));
  except
    Grande := nil;
    Pequeno := nil;
  end;
end;

procedure CurPageChanged(CurPageID: Integer);
begin
  if CurPageID = wpFinished then PorGrande(WizardForm.WizardBitmapImage2)
  else if CurPageID = wpWelcome then PorGrande(WizardForm.WizardBitmapImage);
  if Pequeno <> nil then Pequeno.Visible := WizardForm.WizardSmallBitmapImage.Visible;
  if CurPageID = wpInstalling then Passo := 1 else Passo := 2;
end;

procedure DeinitializeSetup();
begin
  if Relogio <> 0 then KillTimer(0, Relogio);
  Relogio := 0;
end;

// já tem um ForeverSound? Vale também para quem instalou pelo .bat antigo (sem registro no Windows)
function JaInstalado(): Boolean;
var M: AnsiString; S: String; P: Integer;
begin
  DesinstStr := '';
  if not RegQueryStringValue(HKCU, 'Software\Microsoft\Windows\CurrentVersion\Uninstall\{9C1E5A74-2B6F-4D38-8E0A-7F3C5D91B246}_is1', 'UninstallString', DesinstStr) then DesinstStr := '';
  VersaoAnt := '';
  Result := LoadStringFromFile(ExpandConstant('{userappdata}\Adobe\CEP\extensions\ForeverSound\CSXS\manifest.xml'), M);
  if not Result then Exit;
  S := String(M);
  P := Pos('ExtensionBundleVersion="', S);
  if P = 0 then Exit;
  S := Copy(S, P + 24, 20);
  VersaoAnt := Copy(S, 1, Pos('"', S) - 1);
end;

// instalado de novo: escolher entre atualizar e desinstalar
procedure InitializeWizard();
var Sub, Acao: String; A, B: Int64;
begin
  if WizardSilent() then Exit;
  IniciarAnimacao();
  if not JaInstalado() then Exit;
  Acao := 'Atualizar o ForeverSound para a versão {#AppVer}';
  if VersaoAnt <> '' then
  begin
    Sub := 'Instalado: versão ' + VersaoAnt + '   ·   Este instalador: versão {#AppVer}';
    if StrToVersion(VersaoAnt, A) and StrToVersion('{#AppVer}', B) then
    begin
      if ComparePackedVersion(A, B) = 0 then Acao := 'Reinstalar o ForeverSound {#AppVer}';
      if ComparePackedVersion(A, B) > 0 then Acao := 'Voltar para a versão {#AppVer} (a sua é mais nova)';
    end;
  end else Sub := 'Este instalador: versão {#AppVer}';
  ModoPage := CreateInputOptionPage(wpWelcome, 'O ForeverSound já está neste computador', Sub,
    'O que você quer fazer? Seus sons, favoritos, histórico e ajustes ficam como estão.', True, False);
  ModoPage.Add(Acao);
  if DesinstStr <> '' then ModoPage.Add('Desinstalar o ForeverSound');
  ModoPage.SelectedValueIndex := 0;
end;

function NextButtonClick(CurPageID: Integer): Boolean;
var R: Integer;
begin
  Result := True;
  if (ModoPage = nil) or (CurPageID <> ModoPage.ID) or (ModoPage.SelectedValueIndex <> 1) then Exit;
  Result := False;
  if MsgBox('Desinstalar o ForeverSound?' + #13#10 + #13#10 + 'Seus sons, favoritos e histórico NÃO são tocados.', mbConfirmation, MB_YESNO) <> IDYES then Exit;
  if Exec(RemoveQuotes(DesinstStr), '/SILENT /NORESTART', '', SW_SHOW, ewWaitUntilTerminated, R) then
    MsgBox('O ForeverSound foi removido.' + #13#10 + 'Seus sons continuam no PC.', mbInformation, MB_OK)
  else
    MsgBox('Não consegui abrir o desinstalador. Use Configurações do Windows › Aplicativos › ForeverSound.', mbError, MB_OK);
  Desinstalou := True;
  WizardForm.Close;
end;

procedure CancelButtonClick(CurPageID: Integer; var Cancel, Confirm: Boolean);
begin
  if Desinstalou then Confirm := False;
end;

// resumo antes de instalar
function UpdateReadyMemo(Space, NewLine, MemoUserInfoInfo, MemoDirInfo, MemoTypeInfo, MemoComponentsInfo, MemoGroupInfo, MemoTasksInfo: String): String;
begin
  Result := 'ForeverSound {#AppVer}' + NewLine + NewLine +
    'Onde aparece no Premiere:' + NewLine + Space + 'Janela › Extensões › ForeverSound' + NewLine + NewLine +
    'Pasta do plugin:' + NewLine + Space + ExpandConstant('{app}') + NewLine + NewLine +
    'Pode instalar com o Premiere aberto. Seus sons não são tocados.';
end;
