# Local compatibility build of Compellio v0.0.7. Original source and base images are pinned.
FROM mcr.microsoft.com/dotnet/sdk:8.0-alpine@sha256:4f4992f8f302150e4adb5e78c324731e968493a30c0638985ba29cb42a858cd6 AS build
WORKDIR /source
ADD --checksum=sha256:a8f46959f3bac1785f3858e89dcba38be4a1fce08319bd09533db8621445ec0d https://codeload.github.com/compellio/DCAP.Web/tar.gz/dc69ca8c039cb1aa25df2ff994fb4dd8e96e0883 /tmp/source.tar.gz
RUN tar xzf /tmp/source.tar.gz --strip-components=1 && \
    grep -Fq 'contract.ContractAddress = "0x" + splitAddress.LastOrDefault();' RestApi/Models/V1/TAR.cs && \
    sed -i 's/contract.ContractAddress = "0x" + splitAddress.LastOrDefault();/var address = splitAddress.Last(); contract.ContractAddress = address.StartsWith("0x", StringComparison.OrdinalIgnoreCase) ? address : "0x" + address;/' RestApi/Models/V1/TAR.cs && \
    dotnet publish Compellio.DCAP.Web.csproj -c Debug -o /out

FROM ghcr.io/compellio/dcap-web@sha256:2ee35cf70ae2cfcec7a6b9350a32689fd66bcdacd194795902160be63cb78417
LABEL org.opencontainers.image.description="Local build of Compellio DCAP.Web v0.0.7 with normalized EVM address on update"
COPY --from=build /out/Compellio.DCAP.Web.dll /out/Compellio.DCAP.Web.pdb /app/
